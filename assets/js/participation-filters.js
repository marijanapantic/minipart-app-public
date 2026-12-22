document.addEventListener("DOMContentLoaded", function () {
  const page = document.querySelector(".articles-about-participation-main");
  if (!page) return;

  const countrySelect = page.querySelector(".country-select");
  if (countrySelect?.dataset.language === "sr") {
    const collator = new Intl.Collator("sr-Cyrl");
    countrySelect.querySelectorAll("ul.dropdown-menu").forEach(function (menu) {
      const items = Array.from(menu.children);
      items.sort(function (a, b) {
        return collator.compare(
          a.querySelector("a").textContent.trim(),
          b.querySelector("a").textContent.trim()
        );
      });
      menu.append(...items);
    });
  }

  const searchInput = page.querySelector("#article-search");
  const articles = page.querySelectorAll(".article");
  // Display labels can be translated; article metadata uses English values.
  const countryValues = new Map(
    Array.from(page.querySelectorAll("[data-filter-value]"), function (item) {
      return [item.textContent.trim().toLowerCase(), item.dataset.filterValue.toLowerCase()];
    })
  );

  function filterArticles() {
    const input = searchInput.value.trim().toLowerCase();
    const query = countryValues.get(input) || input;
    articles.forEach(function (article) {
      article.style.display = article.textContent.toLowerCase().includes(query)
        ? "block"
        : "none";
    });
  }

  searchInput.addEventListener("input", filterArticles);
  page.querySelectorAll(".country-filter").forEach(function (item) {
    item.addEventListener("click", function (event) {
      event.preventDefault();
      searchInput.value = item.textContent.trim().toLowerCase();
      filterArticles();
    });
  });

  const submenuToggles = page.querySelectorAll(".dropdown-submenu > a");
  function closeSubmenus(except) {
    submenuToggles.forEach(function (toggle) {
      if (toggle !== except) {
        toggle.nextElementSibling.classList.remove("show");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  submenuToggles.forEach(function (toggle) {
    toggle.addEventListener("click", function (event) {
      event.stopPropagation();
      event.preventDefault();
      closeSubmenus(toggle);
      const expanded = toggle.nextElementSibling.classList.toggle("show");
      toggle.setAttribute("aria-expanded", String(expanded));
    });
  });

  document.addEventListener("click", function () {
    closeSubmenus();
  });
  page.querySelectorAll(".dropdown").forEach(function (dropdown) {
    dropdown.addEventListener("hidden.bs.dropdown", function () {
      closeSubmenus();
    });
  });
});
