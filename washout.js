// Same model as the PenPal app (PharmacokineticsCalculator.washoutProjection):
// first-order elimination, level relative to the moment right after the last dose,
// "clear" at five half-lives (about 3% left).
(function (root) {
    'use strict';

    var HOUR_MS = 3600 * 1000;
    var CLEAR_HALF_LIVES = 5;

    function percentRemaining(hoursSinceLastDose, halfLifeHours) {
        if (!(hoursSinceLastDose >= 0) || !(halfLifeHours > 0)) return null;
        return 100 * Math.pow(0.5, hoursSinceLastDose / halfLifeHours);
    }

    function halfLivesElapsed(hoursSinceLastDose, halfLifeHours) {
        if (!(hoursSinceLastDose >= 0) || !(halfLifeHours > 0)) return null;
        return hoursSinceLastDose / halfLifeHours;
    }

    function clearByDate(lastDose, halfLifeHours) {
        return new Date(lastDose.getTime() + CLEAR_HALF_LIVES * halfLifeHours * HOUR_MS);
    }

    function weeklyTable(halfLifeHours, weeks) {
        var rows = [];
        for (var week = 1; week <= weeks; week++) {
            rows.push({ week: week, percent: percentRemaining(week * 168, halfLifeHours) });
        }
        return rows;
    }

    function formatPercent(percent) {
        if (percent === null) return '';
        if (percent >= 10) return Math.round(percent) + '%';
        if (percent >= 1) return percent.toFixed(1) + '%';
        return '<1%';
    }

    var api = {
        CLEAR_HALF_LIVES: CLEAR_HALF_LIVES,
        percentRemaining: percentRemaining,
        halfLivesElapsed: halfLivesElapsed,
        clearByDate: clearByDate,
        weeklyTable: weeklyTable,
        formatPercent: formatPercent
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
        return;
    }
    root.Washout = api;

    function toLocalInputValue(date) {
        var pad = function (n) { return String(n).padStart(2, '0'); };
        return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
            'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    function formatDate(date) {
        return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }

    function drawCurve(svg, halfLifeHours, spanHours, markerHours) {
        var width = 600, height = 220, left = 64, right = 12, top = 12, bottom = 32;
        var plotW = width - left - right, plotH = height - top - bottom;
        var x = function (h) { return left + (h / spanHours) * plotW; };
        var y = function (p) { return top + (1 - p / 100) * plotH; };
        var parts = [];

        [100, 50, 25].forEach(function (p) {
            parts.push('<line class="grid" x1="' + left + '" x2="' + (width - right) + '" y1="' + y(p) + '" y2="' + y(p) + '"/>');
            parts.push('<text class="axis" x="' + (left - 8) + '" y="' + (y(p) + 4) + '" text-anchor="end">' + p + '%</text>');
        });
        var weeks = Math.round(spanHours / 168);
        for (var w = 0; w <= weeks; w++) {
            parts.push('<text class="axis" x="' + x(w * 168) + '" y="' + (height - 10) + '" text-anchor="middle">' + w + '</text>');
        }

        var points = [];
        for (var h = 0; h <= spanHours; h += spanHours / 120) {
            points.push(x(h).toFixed(1) + ',' + y(percentRemaining(h, halfLifeHours)).toFixed(1));
        }
        parts.push('<polyline class="curve" points="' + points.join(' ') + '"/>');

        var clearH = CLEAR_HALF_LIVES * halfLifeHours;
        if (clearH <= spanHours) {
            parts.push('<line class="clear" x1="' + x(clearH) + '" x2="' + x(clearH) + '" y1="' + top + '" y2="' + (top + plotH) + '"/>');
        }
        if (markerHours !== null && markerHours >= 0 && markerHours <= spanHours) {
            parts.push('<circle class="marker" cx="' + x(markerHours) + '" cy="' + y(percentRemaining(markerHours, halfLifeHours)) + '" r="6"/>');
        }
        svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
        svg.innerHTML = parts.join('');
    }

    function initCalculator(form) {
        var lastDoseInput = form.querySelector('[name="last-dose"]');
        var halfLifeSelect = form.querySelector('[name="half-life"]');
        var out = {
            percent: form.querySelector('[data-out="percent"]'),
            halfLives: form.querySelector('[data-out="half-lives"]'),
            clearBy: form.querySelector('[data-out="clear-by"]'),
            note: form.querySelector('[data-out="note"]')
        };
        var svg = form.querySelector('svg.decay');
        var spanHours = Number(form.dataset.spanWeeks) * 168;

        var weekAgo = new Date(Date.now() - 7 * 24 * HOUR_MS);
        weekAgo.setMinutes(0, 0, 0);
        lastDoseInput.value = toLocalInputValue(weekAgo);
        lastDoseInput.max = toLocalInputValue(new Date());

        function clearResults() {
            out.percent.textContent = '–';
            out.halfLives.textContent = '–';
            out.clearBy.textContent = '–';
        }

        function update() {
            var halfLifeHours = Number(halfLifeSelect.value);
            var lastDose = new Date(lastDoseInput.value);
            var now = new Date();
            if (isNaN(lastDose.getTime())) {
                clearResults();
                out.note.textContent = 'Enter the date and time of your last injection.';
                drawCurve(svg, halfLifeHours, spanHours, null);
                return;
            }
            var hours = (now.getTime() - lastDose.getTime()) / HOUR_MS;
            if (hours < 0) {
                clearResults();
                out.note.textContent = 'That date is in the future. Enter the date of an injection you already took.';
                drawCurve(svg, halfLifeHours, spanHours, null);
                return;
            }
            var clearDate = clearByDate(lastDose, halfLifeHours);
            out.percent.textContent = formatPercent(percentRemaining(hours, halfLifeHours));
            out.halfLives.textContent = halfLivesElapsed(hours, halfLifeHours).toFixed(1);
            out.clearBy.textContent = formatDate(clearDate);
            out.note.textContent = now >= clearDate
                ? 'More than five half-lives have passed. By this model, about 3% or less of the level after your last dose remains.'
                : 'Compared with the level right after your last dose. The estimate is the same for every dose strength.';
            drawCurve(svg, halfLifeHours, spanHours, hours);
        }

        lastDoseInput.addEventListener('input', update);
        halfLifeSelect.addEventListener('change', update);
        update();
    }

    document.addEventListener('DOMContentLoaded', function () {
        Array.prototype.forEach.call(document.querySelectorAll('form.washout'), initCalculator);
    });
})(this);
