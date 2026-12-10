import Link from "next/link";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-16">
      <h1 className="text-2xl">{copy.notFound.title}</h1>
      <p className="text-muted-foreground">{copy.notFound.body}</p>
      <Button asChild>
        <Link href="/">{copy.notFound.back}</Link>
      </Button>
    </div>
  );
}
