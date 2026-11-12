import type { ReactNode } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Variant } from "@/lib/catalog";

export function ArtworkDialog({
  title,
  description,
  preview,
  summary,
  children,
  restoreFocus,
}: {
  title: string;
  description: string;
  preview?: ReactNode;
  summary: ReactNode;
  children?: ReactNode;
  restoreFocus: () => void;
}) {
  return (
    <DialogContent
      className="artwork-dialog flex flex-col overflow-hidden w-[calc(100%-2rem)] sm:max-w-[900px] p-5 sm:p-7"
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        restoreFocus();
      }}
    >
      <DialogHeader className="shrink-0">
        <DialogTitle className="text-2xl font-semibold">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="detail-scroll">
        <div className={preview ? "detail-layout" : "mt-2"}>
          {preview && <div className="detail-preview">{preview}</div>}
          <div className="detail-copy">{summary}</div>
        </div>
        {children}
      </div>
    </DialogContent>
  );
}

export function ArtworkDownloads({
  name,
  variants,
  url,
}: {
  name: string;
  variants: Record<"256" | "512", Variant>;
  url: (size: "256" | "512") => string;
}) {
  return (
    <div className="detail-downloads">
      {(["256", "512"] as const).map((size) => (
        <Button
          key={size}
          variant={size === "256" ? "default" : "outline"}
          asChild
        >
          <a href={url(size)} download={`${name}.${size}.webp`}>
            <Download aria-hidden="true" />
            下载 {size} px · {Math.ceil(variants[size].bytes / 1024)} KB
          </a>
        </Button>
      ))}
    </div>
  );
}
