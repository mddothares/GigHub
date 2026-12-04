// Forgot password: always the same answer, so accounts cannot be discovered (FR-28).
import { post } from "../api.js";
import { mount } from "../layout.js";
import { $, showErrors, busy } from "../ui.js";

await mount({ withFooter: false });
$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  busy(form.querySelector("button"), async () => {
    try {
      const res = await post("auth/forgot", { email: $("#email").value });
      form.outerHTML = `<div class="banner ok"><i class="ph-fill ph-envelope-simple"></i><p>${res.message} The link expires after one hour.</p></div><a class="link small" href="login.html">Back to log in</a>`;
    } catch (err) { showErrors(form, err); }
  });
});
