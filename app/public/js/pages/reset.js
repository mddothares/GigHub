// Reset password: the email link brings the recovery token in the URL fragment (never sent to our server logs).
import { post } from "../api.js";
import { mount } from "../layout.js";
import { $, showErrors, busy } from "../ui.js";

await mount({ withFooter: false });
const hash = new URLSearchParams(location.hash.slice(1));
const token = hash.get("access_token");
history.replaceState(null, "", location.pathname);
if (!token || hash.get("error")) {
  $("#form").outerHTML = `<div class="banner bad"><i class="ph ph-warning-circle"></i><p>${hash.get("error_description")?.replace(/\+/g, " ") || "This reset link is not valid or has expired."} <a class="link" href="forgot.html">Ask for a new link</a>.</p></div>`;
} else {
  $("#form").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    busy(form.querySelector("button"), async () => {
      try {
        await post("auth/reset", { access_token: token, new_password: $("#new_password").value });
        form.outerHTML = `<div class="banner ok"><i class="ph-fill ph-check-circle"></i><p>Your password was changed. <a class="link" href="login.html">Log in</a> with the new one.</p></div>`;
      } catch (err) { showErrors(form, err); }
    });
  });
}
