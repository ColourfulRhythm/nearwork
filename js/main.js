const form = document.querySelector("#interest-form");
const success = document.querySelector("#success");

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
      const phone = digits.length >= 10 && digits.length <= 15;
      if (!email && !phone) return "Add an email or a WhatsApp number.";
      return "";
    },
  },
  {
    name: "area",
    check(value) {
      const area = value.trim();
      if (area.length < 2) return "Add the area where you work.";
      const streetLike = /street|st\.|road|rd\.|avenue|ave\.|close|crescent|way|boulevard/i.test(area);
      const words = area.split(/\s+/);
      if (area.length > 40 || streetLike || (/\d/.test(area) && (area.includes(",") || words.length > 2))) {
        return "The office area is enough — Oniru or Victoria Island, for example.";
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

  const button = form.querySelector("button");
  button.disabled = true;

  const entry = {
    name: form.elements.name.value.trim(),
    contact: form.elements.contact.value.trim(),
    area: form.elements.area.value.trim(),
    company: form.elements.company.value.trim(),
    consent: true,
  };

  try {
    const response = await fetch("/api/interest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    if (!response.ok) throw new Error("save failed");
  } catch {
    button.disabled = false;
    showError("consent", "We couldn’t save that. Please try again.");
    return;
  }

  form.hidden = true;
  success.hidden = false;
  success.focus();
});
