import { handleUpload } from "@vercel/blob/client";
import { requireAdmin } from "../../lib/auth.js";
import { send, methodNotAllowed } from "../../lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);

  try {
    const jsonResponse = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const admin = await requireAdmin(req);
        if (!admin) throw new Error("Administrator authentication required.");
        if (!pathname.startsWith("products/")) throw new Error("Only product images may be uploaded.");

        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
          maximumSizeInBytes: 4 * 1024 * 1024,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ adminId: admin.id })
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        if (!tokenPayload) throw new Error("Missing upload authorization context.");
        // The admin product form saves blob.url as the product image URL.
        // No customer or payment data is stored in Blob.
      }
    });
    return send(res, 200, jsonResponse);
  } catch (error) {
    const message = error?.message === "Administrator authentication required."
      ? error.message
      : "Image upload could not be authorized or completed.";
    return send(res, 400, { error: message });
  }
}
