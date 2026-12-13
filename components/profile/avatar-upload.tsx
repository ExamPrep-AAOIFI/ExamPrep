"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { saveAvatar } from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseEnv } from "@/lib/supabase/env";

import { Avatar } from "./avatar";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const SIZE = 256;

/** Centre-crops and resizes to 256×256; WebP where supported, else JPEG. */
async function resize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  bitmap.close();
  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await toBlob("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("could not encode");
  return jpeg;
}

/** Profile → Edit: change or remove the photo. */
export function AvatarUpload({
  userId,
  name,
  avatarUrl,
}: {
  userId: string;
  name: string;
  avatarUrl: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(avatarUrl);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setMessage("Please choose a JPEG, PNG or WebP image.");
    if (file.size > MAX_BYTES) return setMessage("Please choose an image under 2 MB.");
    if (!getSupabaseEnv()) return setMessage("Photos aren't available yet.");
    setMessage(null);
    startTransition(async () => {
      try {
        const blob = await resize(file);
        const ext = blob.type === "image/webp" ? "webp" : "jpg";
        const path = `${userId}/${Date.now()}.${ext}`;
        const { error } = await createClient()
          .storage.from("avatars")
          .upload(path, blob, { contentType: blob.type, upsert: false, cacheControl: "31536000" });
        if (error) throw error;
        const saveError = await saveAvatar(path);
        if (saveError) return setMessage(saveError);
        setPreview(URL.createObjectURL(blob));
        setMessage("Photo saved.");
      } catch {
        setMessage("Your photo could not be uploaded. Please try again.");
      }
    });
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <Avatar url={preview} name={name} seed={userId} size={96} />
      <div className="grid w-full gap-2 sm:w-auto">
        <input
          ref={input}
          type="file"
          accept={TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
          <Button type="button" variant="outline" disabled={pending} onClick={() => input.current?.click()}>
            <Camera aria-hidden />
            {pending ? "Uploading…" : preview ? "Change photo" : "Add photo"}
          </Button>
          {preview ? (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const error = await saveAvatar(null);
                  if (error) setMessage(error);
                  else {
                    setPreview(null);
                    setMessage("Photo removed.");
                  }
                })
              }
            >
              <Trash2 aria-hidden />
              Remove
            </Button>
          ) : null}
        </div>
        <p aria-live="polite" className="text-center text-sm text-muted-foreground sm:text-left">
          {message ?? "JPEG, PNG or WebP, up to 2 MB."}
        </p>
      </div>
    </div>
  );
}
