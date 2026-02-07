(function () {
    'use strict';

    function $(selector, root) { return (root || document).querySelector(selector); }
    function $all(selector, root) { return Array.from((root || document).querySelectorAll(selector)); }

    function animateProgressBars() {
        $all('.progress-bar').forEach(bar => {
            const pct = Number(bar.getAttribute('data-percentage') || 0);
            bar.style.transition = 'width 1.2s ease';
            bar.style.width = '0%';
            requestAnimationFrame(() => requestAnimationFrame(() => {
                bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
            }));
        });
    }

    function animateNumbers() {
        $all('.card .value').forEach(el => {
            const finalVal = parseInt(String(el.textContent).replace(/[^0-9-]/g, ''), 10);
            if (!isFinite(finalVal)) return;
            const duration = 1000; // ms
            const steps = 30;
            const increment = finalVal / steps;
            let current = 0;
            el.textContent = '0';
            const timer = setInterval(() => {
                current += increment;
                if (current >= finalVal) {
                    el.textContent = String(finalVal);
                    clearInterval(timer);
                } else {
                    el.textContent = String(Math.floor(current));
                }
            }, duration / steps);
        });
    }

    function enableRipples() {
        $all('.btn, button').forEach(btn => {
            btn.style.position = btn.style.position || 'relative';
            btn.style.overflow = 'hidden';
            btn.addEventListener('click', function (e) {
                const rect = this.getBoundingClientRect();
                const size = Math.max(rect.width, rect.height);
                const x = e.clientX - rect.left - size / 2;
                const y = e.clientY - rect.top - size / 2;
                const ripple = document.createElement('span');
                ripple.className = 'ripple';
                ripple.style.width = ripple.style.height = size + 'px';
                ripple.style.left = x + 'px';
                ripple.style.top = y + 'px';
                this.appendChild(ripple);
                setTimeout(() => ripple.remove(), 600);
            });
        });
    }

    function showAchievement(title, message, icon) {
        const toast = document.createElement('div');
        toast.className = 'achievement-popup';
        toast.innerHTML = `
            <div class="icon">${icon || '🏆'}</div>
            <div class="text">
                <div class="title">${title || 'Success'}</div>
                <div class="desc">${message || ''}</div>
            </div>
        `;
        document.body.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    function showFloatingXP(amount, element) {
        if (!element) return;
        const rect = element.getBoundingClientRect();
        const fxp = document.createElement('div');
        fxp.className = 'floating-xp';
        fxp.textContent = `+${amount} XP`;
        fxp.style.left = (rect.left + rect.width / 2) + 'px';
        fxp.style.top = rect.top + 'px';
        document.body.appendChild(fxp);
        requestAnimationFrame(() => fxp.classList.add('show'));
        setTimeout(() => fxp.remove(), 1500);
    }

    function initTooltips() {
        $all('[data-tooltip]').forEach(el => {
            if (!el.getAttribute('title')) el.setAttribute('title', el.getAttribute('data-tooltip'));
        });
    }

    function injectStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .ripple { position: absolute; border-radius: 50%; background: rgba(255,255,255,0.4); transform: scale(0); animation: ripple 0.6s ease-out; pointer-events: none; }
            @keyframes ripple { to { transform: scale(2); opacity: 0; } }
            .achievement-popup { position: fixed; right: 16px; top: 16px; display: flex; align-items: center; gap: 10px; background: rgba(17,24,39,0.95); color: #fff; padding: 12px 14px; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); transform: translateX(20px); opacity: 0; transition: all .25s ease; z-index: 9999; }
            .achievement-popup.show { transform: translateX(0); opacity: 1; }
            .achievement-popup .icon { font-size: 20px; }
            .achievement-popup .title { font-weight: 700; font-size: 14px; }
            .achievement-popup .desc { font-size: 12px; opacity: .85; }
            .floating-xp { position: fixed; transform: translate(-50%, 0); color: #f59e0b; font-weight: 700; text-shadow: 0 2px 8px rgba(0,0,0,0.3); opacity: 0; transition: all .8s ease; z-index: 9999; }
            .floating-xp.show { transform: translate(-50%, -30px); opacity: 1; }
        `;
        document.head.appendChild(style);
    }

    document.addEventListener('DOMContentLoaded', function () {
        injectStyles();
        initTooltips();
        animateProgressBars();
        animateNumbers();
        enableRipples();
        window.AppUI = { showAchievement, showFloatingXP };
    });
})();
