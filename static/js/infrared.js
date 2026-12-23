$(document).ready(function () {
    $("h6").click(function () {
        event.preventDefault();
        $(this).closest('h6').next('div').toggle();
    });
    $("#toggle_sidebar").click(function (event) {
        event.preventDefault();
        $("#leftpane").toggle();
        $("#content").toggleClass("col-sm-10").toggleClass("col-sm-12");
    });
    $("#toggle_parameters").click(function () {
        $("#upstream").toggle();
    });

    // Table image preview: position the popup with fixed coordinates so it is
    // never clipped by the table's overflow, and clamp it to the viewport so
    // its bottom aligns with the bottom of the page for low rows.
    function positionPreview(wrap) {
        var popup = wrap.querySelector(".preview-popup");
        if (!popup) return;
        var margin = 8;
        var rect = wrap.getBoundingClientRect();
        popup.style.display = "block";
        popup.style.visibility = "hidden";
        var pw = popup.offsetWidth, ph = popup.offsetHeight;
        var vw = window.innerWidth, vh = window.innerHeight;
        var left = rect.right + margin;
        if (left + pw + margin > vw) left = rect.left - pw - margin; // flip left
        left = Math.max(margin, Math.min(left, vw - pw - margin));
        var top = Math.max(margin, Math.min(rect.top, vh - ph - margin));
        popup.style.left = left + "px";
        popup.style.top = top + "px";
        popup.style.visibility = "visible";
        // Re-clamp once the image has loaded and its real height is known.
        var img = popup.querySelector("img");
        if (img && !img.complete) {
            img.addEventListener("load", function () {
                if (popup.style.display === "block") positionPreview(wrap);
            }, { once: true });
        }
    }
    $(document).on("mouseenter", ".image-hover-preview", function () {
        positionPreview(this);
    });
    $(document).on("mouseleave", ".image-hover-preview", function () {
        var popup = this.querySelector(".preview-popup");
        if (popup) popup.style.display = "none";
    });
    // --- search-box term completion (Solr facet.prefix via /suggest) --------
    // Completes against the field chosen in the search dropdown; when "all
    // fields" is selected that value is "text" (Solr's catch-all). Vanilla JS
    // + a Bootstrap dropdown so nothing beyond the bundled assets is needed.
    (function () {
        var input = document.getElementById("search_value");
        if (!input) return;
        var fieldSelect = document.querySelector('select[name="search_field"]');
        var url = input.getAttribute("data-suggest-url") || "/suggest";

        var menu = document.createElement("div");
        menu.className = "dropdown-menu p-0 w-100";
        menu.style.position = "absolute";
        menu.style.top = "100%";
        menu.style.left = "0";
        menu.style.zIndex = "1050";
        menu.style.maxHeight = "20rem";
        menu.style.overflowY = "auto";
        input.parentNode.appendChild(menu);

        var values = [];   // current suggestion strings, in display order
        var active = -1;   // highlighted index, or -1
        var controller = null;
        var timer = null;

        function hide() {
            menu.classList.remove("show");
            menu.innerHTML = "";
            values = [];
            active = -1;
        }

        function choose(value) {
            input.value = value;
            hide();
            input.focus();
        }

        function render(list) {
            menu.innerHTML = "";
            values = list.map(function (s) { return s.value; });
            if (!list.length) { hide(); return; }
            list.forEach(function (s) {
                var el = document.createElement("button");
                el.type = "button";
                el.className = "dropdown-item d-flex justify-content-between align-items-center";
                var v = document.createElement("span");
                v.textContent = s.value;
                var c = document.createElement("span");
                c.className = "text-muted small ms-3";
                c.textContent = s.count;
                el.appendChild(v);
                el.appendChild(c);
                // mousedown (not click) so the input's blur doesn't fire first.
                el.addEventListener("mousedown", function (e) {
                    e.preventDefault();
                    choose(s.value);
                });
                menu.appendChild(el);
            });
            active = -1;
            menu.classList.add("show");
        }

        function setActive(i) {
            var els = menu.querySelectorAll(".dropdown-item");
            if (!els.length) return;
            if (active >= 0) els[active].classList.remove("active");
            active = (i + els.length) % els.length;
            els[active].classList.add("active");
            els[active].scrollIntoView({ block: "nearest" });
        }

        function fetchSuggestions() {
            var q = input.value.trim();
            if (q.length < 1) { hide(); return; }
            // The select's first option carries the core's default_field; with
            // no select at all, omit field and let the server apply it.
            var field = (fieldSelect && fieldSelect.value) ? fieldSelect.value : "";
            if (controller) controller.abort();
            controller = new AbortController();
            var params = new URLSearchParams({ q: q, field: field });
            fetch(url + "?" + params.toString(), {
                signal: controller.signal,
                headers: { "Accept": "application/json" }
            })
                .then(function (r) { return r.ok ? r.json() : []; })
                .then(function (data) { render(data); })
                .catch(function () { /* aborted or network error: ignore */ });
        }

        input.addEventListener("input", function () {
            clearTimeout(timer);
            timer = setTimeout(fetchSuggestions, 200);
        });
        input.addEventListener("keydown", function (e) {
            if (!menu.classList.contains("show")) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
            else if (e.key === "Enter" && active >= 0) { e.preventDefault(); choose(values[active]); }
            else if (e.key === "Escape") { hide(); }
        });
        input.addEventListener("blur", function () { setTimeout(hide, 150); });
        document.addEventListener("click", function (e) {
            if (e.target !== input && !menu.contains(e.target)) hide();
        });
    })();
});
