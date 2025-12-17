"use strict";
(() => {
    ;
    ;
    const DEMO_EVENTS = [
        { start: 30, end: 120 },
        { start: 30, end: 130 },
        { start: 300, end: 330 },
        { start: 290, end: 330 },
        { start: 60, end: 170 },
        { start: 180, end: 240 },
        { start: 200, end: 260 },
        { start: 320, end: 331 },
        { start: 330, end: 335 },
        { start: 330, end: 355 },
        { start: 30, end: 120 }
    ];
    /* Build a randomized set of sample events (HHMM style numeric timestamps) */
    function generateRandomEvents(count) {
        const safeCount = Math.max(0, Math.min(Math.floor(count), 200));
        const events = [];
        for (let i = 0; i < safeCount; i += 1) {
            const hour = Math.floor(Math.random() * 24);
            const minute = Math.floor(Math.random() * 60);
            const duration = Math.floor(Math.random() * 90) + 15; // 15-105 minutes
            const startMinutes = hour * 60 + minute;
            const endMinutes = Math.min(startMinutes + duration, DAY_MINUTES);
            events.push({ start: startMinutes, end: endMinutes });
        }
        return events;
    }
    const DAY_START_HOUR = 0;
    const TOTAL_HOURS = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hours')) || 24;
    const DAY_MINUTES = TOTAL_HOURS * 60;
    const COLUMN_GAP_PX = 4;
    const MIN_FULL_EVENT_HEIGHT = 50; // Mnimum event height for default multiline text mode
    const MIN_COMPACT_EVENT_HEIGHT = 10; // Minimum event height for compact events
    const PIXELS_PER_HOUR = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hour-height')) || 80;
    const PIXELS_PER_MINUTE = PIXELS_PER_HOUR / 60;
    const eventLayer = queryElement('[data-event-layer]');
    const hourLines = queryElement('[data-hour-lines]');
    const hoursColumn = queryElement('[data-hours]');
    const currentDaySubheading = queryElement('[data-current-day]');
    const demoButton = queryElement('[data-demo="base"]');
    const clearButton = queryElement('[data-clear]');
    const randomToggle = queryElement('[data-random-toggle]');
    const randomCountSlider = queryElement('[data-random-count]');
    const randomCountValue = queryElement('[data-random-count-value]');
    buildLayout();
    attachControls();
    function queryElement(selector) {
        const el = document.querySelector(selector);
        if (el === null) {
            throw new Error(`Element '${selector}' not found`);
        }
        return el;
    }
    /* 1. Attach handlers to the 'reset' and 'render demo events' buttons
     * 2. Expose 'renderDay' and 'runCalendarTests' functions globally */
    function attachControls() {
        if (demoButton) {
            demoButton.addEventListener('click', () => {
                const events = (randomToggle === null || randomToggle === void 0 ? void 0 : randomToggle.checked) ? generateRandomEvents(getRandomCount()) : DEMO_EVENTS;
                renderDay(events);
            });
            window.renderDay = renderDay;
            window.runCalendarTests = runCalendarTests;
        }
        if (randomCountSlider && randomCountValue) {
            const syncSlider = (resetValue) => {
                if (resetValue) {
                    randomCountSlider.value = String(DEMO_EVENTS.length);
                    randomCountValue.textContent = String(DEMO_EVENTS.length);
                }
                else {
                    randomCountValue.textContent = randomCountSlider.value;
                }
            };
            randomCountSlider.addEventListener('input', () => {
                randomCountValue.textContent = randomCountSlider.value;
            });
            randomCountSlider.disabled = !(randomToggle === null || randomToggle === void 0 ? void 0 : randomToggle.checked);
            randomToggle === null || randomToggle === void 0 ? void 0 : randomToggle.addEventListener('change', () => {
                const isOn = randomToggle.checked;
                randomCountSlider.disabled = !isOn;
                syncSlider(!isOn);
            });
            // Initial sync
            syncSlider(!(randomToggle === null || randomToggle === void 0 ? void 0 : randomToggle.checked));
        }
        if (clearButton) {
            clearButton.addEventListener('click', () => renderDay([]));
        }
    }
    /* Read user-specified random count or fall back to 20 */
    function getRandomCount() {
        if (!randomCountSlider)
            return 20;
        const value = Number(randomCountSlider.value);
        return Number.isFinite(value) ? value : 20;
    }
    /* Build the calendar container and event layer */
    function buildLayout() {
        if (!hoursColumn || !hourLines)
            return;
        if (currentDaySubheading) {
            currentDaySubheading.innerHTML = `${new Date().toDateString()}`;
        }
        hoursColumn.innerHTML = '';
        hourLines.innerHTML = '';
        for (let i = 0; i < TOTAL_HOURS; i++) {
            const label = formatHour(DAY_START_HOUR + i);
            const block = document.createElement('div');
            block.className = 'hour-mark';
            block.innerHTML = `<span>${label}</span>`;
            hoursColumn.appendChild(block);
        }
        const closing = document.createElement('div');
        closing.className = 'hour-mark';
        closing.style.height = '0px';
        closing.innerHTML = `<span>${formatHour(DAY_START_HOUR + TOTAL_HOURS)}</span>`;
        hoursColumn.appendChild(closing);
        for (let i = 0; i <= TOTAL_HOURS; i++) {
            const y = i * PIXELS_PER_HOUR;
            const line = document.createElement('div');
            line.className = 'hour-line';
            line.style.top = `${y}px`;
            hourLines.appendChild(line);
        }
    }
    function assertValidEvents(rawEvents) {
        if (!Array.isArray(rawEvents)) {
            throw new Error('Input events must be an array');
        }
        rawEvents.forEach((event, idx) => {
            const errPrefix = `Event at index ${idx} is invalid: `;
            if (typeof event !== 'object' || event === null) {
                throw new Error(errPrefix + `Must be an object`);
            }
            const { start, end } = event;
            if (typeof start !== 'number' || !Number.isFinite(start)) {
                throw new Error(errPrefix + "Missing a valid numeric 'start' value");
            }
            if (typeof end !== 'number' || !Number.isFinite(end)) {
                throw new Error(errPrefix + "Missing a valid numeric 'end' value");
            }
            if (start < 0) {
                throw new Error(errPrefix + "Event start time cannot be negative");
            }
            else if (end > DAY_MINUTES) {
                throw new Error(errPrefix + `Event must end before ${DAY_MINUTES + 1}`);
            }
            else if (end <= start) {
                throw new Error(errPrefix + "Event must end after it starts");
            }
        });
    }
    /** Split events into groups of overlapping events (i.e clusters) **/
    function splitEventsIntoClusters(events) {
        const sortedEvents = [...events].sort((a, b) => a.start - b.start);
        const clusters = [];
        let currentCluster = [];
        let endOfCluster = 0;
        sortedEvents.forEach(event => {
            /* If the next event starts after the end of the latest event in the current cluster
            * Push current cluster to  clusters group
            * Start new cluster */
            if (currentCluster.length && event.start >= endOfCluster) {
                clusters.push(currentCluster);
                currentCluster = [];
                endOfCluster = 0;
            }
            /* Append to current cluster and update end of clusetr time */
            currentCluster.push(event);
            endOfCluster = Math.max(endOfCluster, event.end);
        });
        if (currentCluster.length) {
            clusters.push(currentCluster);
        }
        return clusters;
    }
    function layoutCluster(cluster, nPreviousEvents) {
        const columnEndTimes = [];
        const laidOut = [];
        cluster.forEach((event, idx) => {
            /* Find an available column
             * I.E: A column whose latest event has ended
             * Otherwise create a new column */
            let columnIdx = columnEndTimes.findIndex(end => event.start >= end);
            if (columnIdx === -1) {
                columnIdx = columnEndTimes.length;
                columnEndTimes.push(event.end);
            }
            else {
                columnEndTimes[columnIdx] = event.end;
            }
            // Concurrency is the number of columns still occupied at this start time
            const concurrency = columnEndTimes.filter(end => end > event.start).length;
            const laidOutEvent = { ...event,
                column: columnIdx,
                maxParallel: concurrency,
                idx: nPreviousEvents + idx,
                id: `Event ${nPreviousEvents + idx}`,
                width: 0,
                left: 0,
                top: 0,
                height: 0 };
            laidOut.push(laidOutEvent);
            // Update maxParallel for any overlapping events already laid out
            laidOut.forEach(item => {
                if (item === laidOutEvent)
                    return;
                if (item.end > event.start) {
                    item.maxParallel = Math.max(item.maxParallel, concurrency);
                }
            });
        });
        return laidOut;
    }
    /* Assign columns per cluster and computes layout/css for each event */
    function computeLayout(events) {
        const clusters = splitEventsIntoClusters(events);
        let offsetIdx = 0;
        const containerWidth = Math.max(eventLayer.clientWidth, 0);
        const laidOut = [];
        clusters.forEach(cluster => {
            const laidOutCluster = layoutCluster(cluster, offsetIdx);
            offsetIdx += cluster.length;
            const clusterMaxParallel = Math.max(...laidOutCluster.map(evt => evt.maxParallel), 1);
            const totalGap = Math.max(0, clusterMaxParallel - 1) * COLUMN_GAP_PX;
            const availableWidth = Math.max(containerWidth - totalGap, 0);
            const baseWidth = Math.floor(availableWidth / clusterMaxParallel);
            const remainder = availableWidth - baseWidth * clusterMaxParallel;
            laidOutCluster.forEach(evt => {
                const extraForColumn = evt.column < remainder ? 1 : 0;
                const widthPx = baseWidth + extraForColumn;
                const leftPx = evt.column * (baseWidth + COLUMN_GAP_PX) + Math.min(evt.column, remainder);
                const heightPx = Math.max((evt.end - evt.start) * PIXELS_PER_MINUTE, MIN_COMPACT_EVENT_HEIGHT);
                laidOut.push({
                    ...evt,
                    width: widthPx,
                    left: leftPx,
                    top: evt.start * PIXELS_PER_MINUTE,
                    height: heightPx
                });
            });
        });
        // Normalize indices to render order
        return laidOut.map((evt, i) => ({ ...evt, idx: i }));
    }
    function createEventElement(evt) {
        const node = document.createElement('div');
        node.className = 'event';
        node.style.top = `${evt.top}px`;
        node.style.height = `${evt.height}px`;
        node.style.left = `${evt.left}px`;
        node.style.width = `${evt.width}px`;
        const heading = document.createElement('h4');
        const titleText = `Event ${evt.idx + 1}`;
        heading.textContent = titleText;
        const details = document.createElement('p');
        const timeText = `${formatMinutes(evt.start)} - ${formatMinutes(evt.end)}`;
        details.textContent = timeText;
        const tooltip = document.createElement('span');
        tooltip.className = 'event__tooltip';
        tooltip.textContent = `${titleText} — ${timeText}`;
        node.appendChild(tooltip);
        node.addEventListener('mouseenter', () => {
            tooltip.classList.add('show');
            if (eventLayer) {
                const containerRect = eventLayer.getBoundingClientRect();
                const eventRect = node.getBoundingClientRect();
                // Position tooltip horizontally to avoid clipping the container edges
                const centerLeft = eventRect.left + eventRect.width / 2;
                const tipRect = tooltip.getBoundingClientRect();
                const desiredLeft = centerLeft - tipRect.width / 2;
                const minLeft = containerRect.left + 4;
                const maxLeft = containerRect.right - tipRect.width - 4;
                const clampedLeft = Math.min(Math.max(desiredLeft, minLeft), maxLeft);
                const relativeLeft = clampedLeft - eventRect.left;
                tooltip.style.left = `${relativeLeft}px`;
                tooltip.style.transform = 'translateY(-6px)';
            }
        });
        node.addEventListener('mouseleave', () => {
            tooltip.classList.remove('show');
            tooltip.style.left = '';
            tooltip.style.transform = '';
        });
        const hideText = evt.width <= 40;
        const isCompact = evt.height <= MIN_FULL_EVENT_HEIGHT + 2 || evt.width < 140;
        if (!hideText) {
            if (isCompact) {
                node.classList.add('event--compact');
                heading.textContent = `${titleText} — ${timeText}`;
                node.appendChild(heading);
            }
            else {
                node.appendChild(heading);
                node.appendChild(details);
            }
        }
        return node;
    }
    function formatHour(hour24) {
        const suffix = hour24 >= 12 ? 'PM' : 'AM';
        const normalized = hour24 % 12 || 12;
        return `${normalized}${suffix}`;
    }
    function formatMinutes(offset) {
        const absoluteMinutes = DAY_START_HOUR * 60 + offset;
        const hours = Math.floor(absoluteMinutes / 60);
        const minutes = absoluteMinutes % 60;
        const suffix = hours >= 12 ? 'PM' : 'AM';
        const normalizedHour = hours % 12 || 12;
        const paddedMinutes = minutes.toString().padStart(2, '0');
        return `${normalizedHour}:${paddedMinutes} ${suffix}`;
    }
    function clearLayer() {
        if (eventLayer) {
            eventLayer.innerHTML = '';
        }
    }
    /* Lightweight in-browser test runner for critical behaviors */
    function runCalendarTests() {
        const results = [];
        if (!eventLayer) {
            return { pass: false, results: [{ name: 'setup', pass: false, detail: 'No event layer found' }] };
        }
        const originalWidth = eventLayer.style.width;
        // Test 1: very narrow columns hide text
        eventLayer.style.width = '200px';
        const narrowEvents = Array.from({ length: 8 }, () => ({ start: 0, end: 30 }));
        renderDay(narrowEvents);
        const narrowNodes = Array.from(eventLayer.querySelectorAll('.event'));
        const narrowWidths = narrowNodes.map(n => n.getBoundingClientRect().width);
        const anyTextVisible = narrowNodes.some(n => n.querySelector('h4'));
        const hideTextPass = narrowWidths.every(w => w <= 40.5) && !anyTextVisible;
        results.push({ name: 'hide text when narrow', pass: hideTextPass, detail: `widths=${narrowWidths.join(',')}` });
        // Test 2: overlapping events do not horizontally overlap
        eventLayer.style.width = originalWidth;
        const overlappingEvents = [
            { start: 0, end: 60 },
            { start: 0, end: 60 },
            { start: 15, end: 75 },
            { start: 30, end: 90 }
        ];
        renderDay(overlappingEvents);
        const nodes = Array.from(eventLayer.querySelectorAll('.event'));
        const rects = nodes.map(n => n.getBoundingClientRect()).sort((a, b) => a.left - b.left);
        const hasOverlap = rects.some((rect, idx) => {
            if (idx === 0)
                return false;
            const prev = rects[idx - 1];
            return prev.right > rect.left + 0.5;
        });
        results.push({ name: 'no horizontal overlap in cluster', pass: !hasOverlap });
        // Restore original view
        eventLayer.style.width = originalWidth;
        renderDay([]);
        return { pass: results.every(r => r.pass), results };
    }
    function renderDay(events) {
        clearLayer();
        if (!eventLayer)
            return;
        assertValidEvents(events);
        const laidOut = computeLayout(events);
        laidOut.forEach(evt => {
            const el = createEventElement(evt);
            eventLayer.appendChild(el);
        });
    }
})();
