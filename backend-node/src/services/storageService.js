import { createClient } from "@supabase/supabase-js";
import { config } from "../config/env.js";

/**
 * Lazy Supabase Storage wrapper (prevents startup crash when Supabase env vars are unconfigured).
 */
export function createStorageService({
  supabaseUrl = config.SUPABASE_URL,
  supabaseServiceKey = config.SUPABASE_SERVICE_KEY,
  bucketName = config.SUPABASE_BUCKET,
} = {}) {
  let client = null;

  function getClient() {
    if (!supabaseUrl || !supabaseServiceKey || supabaseUrl.includes("your-project")) {
      throw new Error("Supabase Storage credentials are not configured");
    }
    if (!client) {
      client = createClient(supabaseUrl, supabaseServiceKey, {
        auth: { persistSession: false },
      });
    }
    return client;
  }

  return {
    bucketName,
    async uploadDocument({ fileBytes, storagePath, contentType }) {
      const supabase = getClient();
      const { data, error } = await supabase.storage
        .from(bucketName)
        .upload(storagePath, fileBytes, {
          contentType: contentType || "application/octet-stream",
          upsert: false,
        });
      if (error) {
        throw new Error(error.message || "Supabase storage upload failed");
      }
      return data;
    },

    async downloadDocument(storagePath) {
      const supabase = getClient();
      const { data, error } = await supabase.storage
        .from(bucketName)
        .download(storagePath);
      if (error) {
        throw new Error(error.message || "Supabase storage download failed");
      }
      const arrayBuffer = await data.arrayBuffer();
      return Buffer.from(arrayBuffer);
    },

    async deleteDocument(storagePath) {
      const supabase = getClient();
      const { data, error } = await supabase.storage
        .from(bucketName)
        .remove([storagePath]);
      if (error) {
        throw new Error(error.message || "Supabase storage delete failed");
      }
      return data;
    },
  };
}
