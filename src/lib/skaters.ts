// Skatistas: perfis públicos com pista que frequenta e Instagram.
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
import { sanitizeTextInput, textInputSchema } from "./text-input";

export type Skater = { id: string; user_id: string; name: string; bio: string; home_park: string; instagram: string };

export const cleanText = (v: string, max = 100) => sanitizeTextInput(v).slice(0, Math.min(max, 100));
export const skaterInputSchema = z.object({ name: textInputSchema(2), bio: textInputSchema(), home_park: textInputSchema(2), instagram: z.string().regex(/^[A-Za-z0-9._]{0,30}$/) }).strict();
export const cleanInstagram = (v: string) => v.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "").replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);
export const instagramUrl = (handle: string) => `https://instagram.com/${encodeURIComponent(handle)}`;

export async function listSkaters(): Promise<Skater[]> {
  const { data, error } = await supabase.from("skaters").select("id,user_id,name,bio,home_park,instagram").order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}
export async function getSkater(id: string): Promise<Skater | null> {
  const { data, error } = await supabase.from("skaters").select("id,user_id,name,bio,home_park,instagram").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
export async function saveSkater(userId: string, v: { name: string; bio: string; home_park: string; instagram: string }) {
  const data = skaterInputSchema.parse(v);
  const { error } = await supabase.from("skaters").upsert({ user_id: z.string().uuid().parse(userId), ...data }, { onConflict: "user_id" });
  if (error) throw error;
}
