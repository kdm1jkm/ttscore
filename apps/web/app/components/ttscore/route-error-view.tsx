import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Shell } from "./app-chrome";

export function RouteErrorView({ notFound = false }: { notFound?: boolean }) {
  return (
    <Shell
      className="grid min-h-[60dvh] place-items-center py-10 max-[620px]:py-6"
      role="alert"
    >
      <div className="grid w-full max-w-[480px] gap-6">
        <h1 className="m-0 text-2xl font-semibold text-foreground [word-break:keep-all]">
          {notFound
            ? "페이지를 찾을 수 없습니다."
            : "페이지를 불러올 수 없습니다."}
        </h1>
        <div className="flex flex-wrap gap-2">
          {notFound ? (
            <Button asChild className="h-12">
              <Link to="/">홈으로</Link>
            </Button>
          ) : (
            <>
              <Button
                className="h-12"
                onClick={() => location.reload()}
                type="button"
              >
                다시 시도
              </Button>
              <Button asChild className="h-12" variant="outline">
                <Link to="/">홈으로</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </Shell>
  );
}
