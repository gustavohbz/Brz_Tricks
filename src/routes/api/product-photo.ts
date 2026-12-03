import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { PRODUCT_PHOTO_FILE_RE } from "@/lib/products";

const querySchema = z.object({
  productId: z.string().uuid(),
  photo: z.string().regex(PRODUCT_PHOTO_FILE_RE),
});

const NOT_FOUND_HEADERS = { "Cache-Control": "no-store" };

export const Route = createFileRoute("/api/product-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const parsed = querySchema.safeParse({
          productId: params.get("productId") ?? "",
          photo: params.get("photo") ?? "",
        });
        if (!parsed.success) return new Response("Not found", { status: 404, headers: NOT_FOUND_HEADERS });

        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return new Response("Unavailable", { status: 503, headers: NOT_FOUND_HEADERS });

        const publicClient = createClient<Database>(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const h = new Headers(init?.headers);
              if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
              h.set("apikey", key);
              return fetch(input, { ...init, headers: h });
            },
          },
        });

        const { data: product, error } = await publicClient
          .from("products")
          .select("id, user_id, photos")
          .eq("id", parsed.data.productId)
          .is("deleted_at", null)
          .maybeSingle();

        if (error || !product) return new Response("Not found", { status: 404, headers: NOT_FOUND_HEADERS });

        const storagePath = `${product.user_id}/${product.id}/${parsed.data.photo}`;
        if (!product.photos.includes(storagePath)) {
          return new Response("Not found", { status: 404, headers: NOT_FOUND_HEADERS });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: blob, error: downloadError } = await supabaseAdmin.storage
          .from("product-photos")
          .download(storagePath);

        if (downloadError || !blob) return new Response("Not found", { status: 404, headers: NOT_FOUND_HEADERS });

        return new Response(blob, {
          status: 200,
          headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});