const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* التخزين مقفول */ } };

// --- اللغة: الإنجليزي بالـ HTML، والعربي بخاصية data-ar ---
const translated = $$('[data-ar]');
translated.forEach(el => { el.dataset.en = el.innerHTML; });
const attrs = ['alt', 'aria-label'];
const translatedAttrs = attrs.flatMap(a => $$(`[data-ar-${a}]`).map(el => ({ el, a, en: el.getAttribute(a) })));

function setLanguage(lang) {
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    translated.forEach(el => { el.innerHTML = el.dataset[lang]; });
    translatedAttrs.forEach(({ el, a, en }) => el.setAttribute(a, lang === 'ar' ? el.getAttribute(`data-ar-${a}`) : en));
    const btn = $('#lang-btn');
    btn.textContent = lang === 'ar' ? 'EN' : 'AR';
    updateMessage();
    startTyping();
}

$('#lang-btn').addEventListener('click', () => {
    const lang = root.lang === 'ar' ? 'en' : 'ar';
    save('lang', lang);
    setLanguage(lang);
});

// --- الثيم ---
$('#theme-btn').addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    save('theme', root.dataset.theme);
});

// --- النافبار: الأيقونة التي لا تسعها الشاشة تنتقل إلى القائمة الجانبية ---
const navBox = $('.navbar .container');
const navItems = [...$('#nav-icons').children];
const sideItems = [...$('#sidebar-links').children];
const moreBtn = $('#more-btn');
const sidebar = $('#sidebar');
const shade = $('#sidebar-shade');

function fitNav() {
    navItems.forEach(li => { li.hidden = false; });
    const style = getComputedStyle(navBox);
    const list = $('#nav-icons');
    const room = navBox.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        - 2 * parseFloat(style.columnGap) - 2 * $('.navbar .logo').offsetWidth; // الشعار مضروب بـ2 حتى تبقى الأيقونات بالوسط
    // نخفي من الأخير، وأيقونة الصفحة الحالية تبقى ظاهرة دائماً
    const removable = navItems.filter(li => !li.querySelector('.active')).reverse();
    while (list.scrollWidth > room && removable.length) removable.shift().hidden = true;
    sideItems.forEach((li, i) => { li.hidden = !navItems[i].hidden; });
    moreBtn.hidden = navItems.every(li => !li.hidden);
    if (moreBtn.hidden) setSidebar(false);
}

function setSidebar(open) {
    const wasOpen = sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open);
    sidebar.inert = !open;
    shade.hidden = !open;
    moreBtn.setAttribute('aria-expanded', open);
    if (open) $('#sidebar-close').focus();
    else if (wasOpen) moreBtn.focus();
}
moreBtn.addEventListener('click', () => setSidebar(true));
$('#sidebar-close').addEventListener('click', () => setSidebar(false));
shade.addEventListener('click', () => setSidebar(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setSidebar(false); });
new ResizeObserver(fitNav).observe(navBox);
document.fonts?.ready.then(fitNav);

// --- فلتر المشاريع ---
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
    const kind = btn.dataset.filter;
    $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn));
    $$('.project-card').forEach(p => { p.hidden = kind !== 'all' && !p.dataset.kind.split(' ').includes(kind); });
}));

// --- نموذج الطلب ---
const form = $('#builder');
const messageText = {
    en: { hello: 'Hi Harith, I need: ', extras: 'With: ', name: 'My name: ', note: 'Details: ', subject: 'Project request', copied: 'Message copied', failed: 'Copying was blocked. Select the message and copy it yourself.' },
    ar: { hello: 'مرحباً حارث، أحتاج: ', extras: 'مع: ', name: 'اسمي: ', note: 'التفاصيل: ', subject: 'طلب مشروع', copied: 'تم نسخ الرسالة', failed: 'المتصفح منع النسخ. حدد الرسالة وانسخها بنفسك.' }
};
const labelOf = (input) => input.nextElementSibling.textContent;

function buildMessage() {
    const t = messageText[root.lang];
    const extras = [...form.querySelectorAll('[name=extra]:checked')].map(labelOf);
    const name = form.elements.name.value.trim();
    const note = form.elements.note.value.trim();
    return [
        t.hello + labelOf(form.querySelector('[name=type]:checked')),
        extras.length && t.extras + extras.join(root.lang === 'ar' ? '، ' : ', '),
        name && t.name + name,
        note && t.note + note
    ].filter(Boolean).join('\n');
}

function updateMessage() {
    if (!form) return;
    const message = buildMessage();
    const text = encodeURIComponent(message);
    $('#preview').textContent = message;
    $('#send-telegram').href = `https://t.me/itharith?text=${text}`;
    $('#send-email').href = `mailto:harith12342461@gmail.com?subject=${encodeURIComponent(messageText[root.lang].subject)}&body=${text}`;
    $('#copy-status').textContent = '';
}
if (form) {
    form.addEventListener('input', updateMessage);
    form.addEventListener('submit', (e) => e.preventDefault());

    $('#copy-msg').addEventListener('click', async () => {
        const t = messageText[root.lang];
        let result = t.copied;
        try { await navigator.clipboard.writeText(buildMessage()); } catch { result = t.failed; }
        $('#copy-status').textContent = result;
    });

    // request.html?type=store يفتح النموذج والنوع مختار
    const type = new URLSearchParams(location.search).get('type');
    const choice = [...form.querySelectorAll('[name=type]')].find(input => input.value === type);
    if (choice) choice.checked = true;
}

// --- الصور: لوح نشط يتوسع والبقية تضيق ---
const panelBox = $('#panels');
if (panelBox) {
    const panels = $$('.panel');
    let index = 0;
    const show = (i) => {
        index = (i + panels.length) % panels.length;
        panels.forEach((panel, n) => {
            panel.classList.toggle('active', n === index);
            panel.setAttribute('aria-pressed', n === index);
        });
        $('#panel-progress').style.width = `${(index + 1) / panels.length * 100}%`;
    };
    panels.forEach((panel, n) => panel.addEventListener('click', () => show(n)));
    $('#panel-prev').addEventListener('click', () => show(index - 1));
    $('#panel-next').addEventListener('click', () => show(index + 1));
    panelBox.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step) show(index + (root.dir === 'rtl' ? -step : step));
    });
}

// أنيميشن المهارات (Skills Animation)
// كل مهارة تُراقَب لوحدها: مراقبة القسم كاملاً بنسبة 50% كانت تفشل على الموبايل
// لأن القسم أطول من ضعف الشاشة، فتبقى النسب 0%
const skillItems = document.querySelectorAll('.skill-item');
const SKILL_DURATION = 1500; // نفس مدة حركة الشريط في CSS

function setSkill(item, value, barValue = value) {
    item.querySelector('.skill-percent').textContent = Math.round(value) + '%';
    item.querySelector('.fill').style.width = barValue + '%';
}

function animateSkill(item) {
    const target = Number(item.dataset.target);
    const startTime = performance.now();
    let done = false;

    const step = (now) => {
        if (done) return;
        const progress = Math.min(Math.max((now - startTime) / SKILL_DURATION, 0), 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        setSkill(item, target * ease, target);
        if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);

    // ضمان: الرقم النهائي يظهر حتى لو أوقف المتصفح الأنيميشن
    setTimeout(() => {
        done = true;
        setSkill(item, target);
    }, SKILL_DURATION + 100);
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduceMotion || !('IntersectionObserver' in window)) {
    skillItems.forEach(item => setSkill(item, Number(item.dataset.target)));
} else {
    const skillsObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            animateSkill(entry.target);
        });
    }, { threshold: 0.2 });

    skillItems.forEach(item => {
        setSkill(item, 0);
        skillsObserver.observe(item);
    });
}

// --- الظهور مع السكرول: كل عنصر لوحده وبالتتابع ---
if (!reduceMotion && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.filter(entry => entry.isIntersecting).forEach((entry, order) => {
            observer.unobserve(entry.target);
            entry.target.style.setProperty('--i', order);
            entry.target.classList.add('in');
        });
    }, { threshold: 0.12 });
    const reveal = (el, extra) => {
        el.classList.add('rv', ...extra);
        // بعد انتهاء الحركة نرجع العنصر طبيعي حتى تشتغل حركات التحويم
        el.addEventListener('animationend', (e) => {
            if (e.target === el) el.classList.remove('rv', 'rv-title', 'in');
        });
        revealObserver.observe(el);
    };
    $$('.section-title, .cta h2').forEach(el => reveal(el, ['rv-title']));
    $$('.skill-card, .project-card, .service-card, .step-card, .fact, .about-text, .panels, .builder-form, .builder-out, .contact-avatar, .bio, .social-btn').forEach(el => reveal(el, []));
}

// --- البطاقات تميل مع الماوس (ليس على اللمس) ---
if (!reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.project-card, .skill-card').forEach(card => {
        card.classList.add('tilt');
        card.addEventListener('pointermove', (e) => {
            const r = card.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width;
            const y = (e.clientY - r.top) / r.height;
            card.style.setProperty('--mx', `${x * 100}%`);
            card.style.setProperty('--my', `${y * 100}%`);
            card.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
            card.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
            card.classList.add('tilting');
        });
        card.addEventListener('pointerleave', () => card.classList.remove('tilting'));
    });
}

// --- الوظيفة تنكتب حرف حرف بالهيرو ---
const typed = $('#typed');
const roles = {
    en: ['Full Stack Web Developer', 'UI/UX Designer', 'Freelancer'],
    ar: ['مطور Full Stack', 'مصمم واجهات UI/UX', 'مطور مستقل']
};
let typeTimer;
function startTyping() {
    if (!typed) return;
    clearTimeout(typeTimer);
    const list = roles[root.lang];
    if (reduceMotion) { typed.textContent = list.slice(0, 2).join(' & '); return; }
    let word = 0, length = 0, deleting = false;
    const tick = () => {
        const text = list[word];
        length += deleting ? -1 : 1;
        typed.textContent = text.slice(0, length);
        let wait = deleting ? 35 : 75;
        if (!deleting && length === text.length) { deleting = true; wait = 2200; }
        else if (deleting && length === 0) { deleting = false; word = (word + 1) % list.length; wait = 300; }
        typeTimer = setTimeout(tick, wait);
    };
    typeTimer = setTimeout(tick, 700);
}

// --- النافبار تختفي عند النزول وترجع عند الصعود ---
const navbar = $('.navbar');
let lastY = window.scrollY;
window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y > 80 && Math.abs(y - lastY) < 8) return; // نتجاهل الاهتزاز البسيط
    navbar.classList.toggle('nav-hidden', y > 80 && y > lastY);
    lastY = y;
}, { passive: true });
navbar.addEventListener('focusin', () => navbar.classList.remove('nav-hidden'));

// --- زر الصعود ---
const topBtn = $('#scrollToTopBtn');
topBtn.addEventListener('click', () => window.scrollTo({ top: 0 }));
const onScroll = () => { topBtn.hidden = window.scrollY < 300; };
window.addEventListener('scroll', onScroll, { passive: true });

$('#year').textContent = new Date().getFullYear();
setLanguage(root.lang);
onScroll();
