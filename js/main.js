const form = document.querySelector("#interest-form");
const success = document.querySelector("#success");
const saveError = document.querySelector("#save-error");
const dialog = document.querySelector("dialog");
const viewer = dialog.querySelector(".viewer");
const zoom = dialog.querySelector("#zoom");

function setZoom(enabled) {
  viewer.classList.toggle("zoomed", enabled);
  zoom.setAttribute("aria-pressed", String(enabled));
  zoom.setAttribute("aria-label", enabled ? "Zoom out" : "Zoom in");
  viewer.scrollLeft = (viewer.scrollWidth - viewer.clientWidth) / 2;
  viewer.scrollTop = (viewer.scrollHeight - viewer.clientHeight) / 2;
}

document.querySelectorAll(".drawing").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (!dialog.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = link.querySelector("picture, img");
    dialog.querySelector("#drawing-title").textContent = link.classList.contains("plan") ? "Floor plan" : "One bedroom";
    viewer.replaceChildren(image.cloneNode(true));
    dialog.showModal();
    setZoom(false);
  });
});
zoom.addEventListener("click", () => setZoom(!viewer.classList.contains("zoomed")));
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

const rules = [
  {
    name: "name",
    check(value) {
      if (value.trim().length < 2) return "Add your name.";
      return "";
    },
  },
  {
    name: "contact",
    check(value) {
      const contact = value.trim();
      const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
      const digits = contact.replace(/\D/g, "");
      const phone = /^\+?[\d ()-]+$/.test(contact) && digits.length >= 10 && digits.length <= 15;
      if (!email && !phone) return "Add an email or a WhatsApp number.";
      return "";
    },
  },
  {
    name: "area",
    check(value) {
      const area = value.trim();
      if (area.length < 2) return "Add the area where you work.";
      const streetLike = /\b(street|st|road|rd|avenue|ave|close|crescent|way|boulevard)\b/i.test(area);
      if (!/\p{L}/u.test(area) || streetLike || /^\d/.test(area)) {
        return "Just the area, please — Lekki Phase 1, VI or Ikoyi, for example.";
      }
      return "";
    },
  },
];

function showError(id, message) {
  const error = document.querySelector(`#${id}-error`);
  const input = document.querySelector(`#${id}`);
  error.textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

rules.forEach((rule) => {
  const input = form.elements[rule.name];
  input.addEventListener("input", () => {
    if (input.getAttribute("aria-invalid") === "true") {
      showError(rule.name, rule.check(input.value));
    }
  });
});

form.elements.consent.addEventListener("change", () => {
  if (form.elements.consent.getAttribute("aria-invalid") === "true") {
    showError("consent", form.elements.consent.checked ? "" : "Tick this so we can write to you.");
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  if (button.disabled) return;
  saveError.textContent = "";
  let firstInvalid = null;

  rules.forEach((rule) => {
    const input = form.elements[rule.name];
    const message = rule.check(input.value);
    showError(rule.name, message);
    if (message && !firstInvalid) firstInvalid = input;
  });

  const consentMessage = form.elements.consent.checked ? "" : "Tick this so we can write to you.";
  showError("consent", consentMessage);
  if (consentMessage && !firstInvalid) firstInvalid = form.elements.consent;

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  button.disabled = true;
  button.querySelector("span").textContent = "Registering…";

  const entry = {
    name: form.elements.name.value.trim(),
    contact: form.elements.contact.value.trim(),
    area: form.elements.area.value.trim(),
    company: form.elements.company.value.trim(),
    consent: true,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
      signal: controller.signal,
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error("save failed");
  } catch {
    saveError.textContent = "We couldn’t confirm your registration. Check your connection and try again.";
    return;
  } finally {
    clearTimeout(timeout);
    button.disabled = false;
    button.querySelector("span").textContent = "Register interest";
  }

  form.hidden = true;
  success.hidden = false;
  success.focus();
});

// Pages serves the drawings directly, but registrations always go to the private API.
if (location.hostname === "colourfulrhythm.github.io") {
  form.action = new URL("/api/interest", document.querySelector('link[rel="canonical"]').href);
}
form.hidden = false;
