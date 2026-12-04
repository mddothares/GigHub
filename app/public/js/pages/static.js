// Static pages (safety, 404): header, footer and theme only.
import { mount } from "../layout.js";

mount({ current: location.pathname.endsWith("safety.html") ? "safety.html" : "" });
