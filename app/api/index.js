// Vercel serverless entry. vercel.json rewrites every /api/* request here (single function, see docs/decisions.md D-001).
import { handle } from "../server/app.js";

export default function handler(req, res) {
  return handle(req, res);
}
