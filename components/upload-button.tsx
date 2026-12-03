"use client";

// El CSS de UploadThing se importa en app/globals.css dentro de una capa:
// su build trae utilidades de Tailwind sin @layer y, sin capa, ganaban a
// las utilidades de la app (rompía los sm:/md:/lg: en las páginas con subida).
import { UploadButton } from "@uploadthing/react";
import type { OurFileRouter } from "@/app/api/uploadthing/core";
import { useAuthStore } from "@/lib/auth-context";

type Endpoint = keyof OurFileRouter;

export function ImageUpload({
  endpoint,
  onUploadComplete,
  onUploadError,
  disabled,
}: {
  endpoint: Endpoint;
  onUploadComplete: (url: string) => void;
  onUploadError?: (error: Error) => void;
  disabled?: boolean;
}) {
  const token = useAuthStore((state) => state.token);
  return (
    <UploadButton<OurFileRouter, Endpoint>
      endpoint={endpoint}
      headers={token ? { Authorization: `Bearer ${token}` } : undefined}
      disabled={disabled}
      onClientUploadComplete={(res) => {
        const file = res?.[0];
        const url = file?.ufsUrl || file?.url;
        if (url) onUploadComplete(url);
      }}
      onUploadError={(error) => {
        console.error("[ImageUpload]", error);
        onUploadError?.(error);
      }}
      className="ut-button:bg-primary ut-button:text-primary-foreground ut-button:h-10 ut-button:px-4 ut-button:rounded-md ut-button:text-sm ut-button:font-medium ut-button:hover:bg-primary/90 ut-allowed-content:text-muted-foreground ut-allowed-content:text-xs ut-label:text-muted-foreground ut-button:ut-uploading:bg-primary/70"
    />
  );
}
