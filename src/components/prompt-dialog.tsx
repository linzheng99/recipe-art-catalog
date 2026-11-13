import { Copy } from "lucide-react";
import { useCatalogStore } from "@/stores/catalog-store";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { copyText } from "@/lib/clipboard";
import { COMMON_PROMPT } from "@/lib/prompt-template";

export function PromptDialog() {
  const copied = useCatalogStore((state) => state.notice === "Prompt 已复制");
  return (
    <Dialog defaultOpen={window.location.hash === "#prompt"}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Prompt
        </Button>
      </DialogTrigger>
      <DialogContent className="site-dialog">
        <DialogTitle>公共生成 Prompt</DialogTitle>
        <DialogDescription>
          替换「菜名」和「成品描述」，就能用同一套画风绘制不同菜品。
        </DialogDescription>
        <pre
          className="common-prompt-text"
          tabIndex={0}
          aria-label="公共生成 Prompt 模板"
        >
          <code>{COMMON_PROMPT}</code>
        </pre>
        <Button
          className="justify-self-start"
          variant="outline"
          onClick={() => void copyText(COMMON_PROMPT, "Prompt 已复制")}
        >
          <Copy aria-hidden="true" />
          复制公共 Prompt
        </Button>
        {copied && <p role="status">Prompt 已复制</p>}
      </DialogContent>
    </Dialog>
  );
}
