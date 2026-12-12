import type {
  AdminResourceItem,
  AdminResourceKind,
} from "@ttscore/protocol/http/admin";
import { ChevronDown, Copy, Ellipsis, Trash2 } from "lucide-react";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isUnauthorized, listAdminResources } from "@/lib/admin-api-client";
import { copyText } from "@/lib/copy-text";
import {
  AdminDeleteDialog,
  type AdminDeleteOutcome,
} from "./admin-delete-dialog";
import {
  type AdminSearchForm,
  adminKindLabels,
  adminResourceLink,
  emptyAdminSearch,
  formatKstDateTime,
  searchError,
  searchToQuery,
} from "./admin-view-model";

type ListState = {
  items: AdminResourceItem[];
  nextCursor: string | null;
  status: "loading" | "ready" | "error";
};

export function AdminResourceList({
  kind,
  onDeleted,
  onUnauthorized,
}: {
  kind: AdminResourceKind;
  onDeleted: () => void;
  onUnauthorized: () => void;
}) {
  const [form, setForm] = useState<AdminSearchForm>(emptyAdminSearch);
  const [applied, setApplied] = useState<AdminSearchForm>(emptyAdminSearch);
  const [list, setList] = useState<ListState>({
    items: [],
    nextCursor: null,
    status: "loading",
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const [deleting, setDeleting] = useState<AdminResourceItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const request = useRef<AbortController | null>(null);
  const labels = adminKindLabels[kind];
  const formError = searchError(form);

  const load = useCallback(
    async (search: AdminSearchForm, cursor?: string) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      try {
        const page = await listAdminResources(
          kind,
          { ...searchToQuery(search), cursor },
          controller.signal,
        );
        setList((current) => ({
          items: cursor ? [...current.items, ...page.items] : page.items,
          nextCursor: page.nextCursor,
          status: "ready",
        }));
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isUnauthorized(error)) onUnauthorized();
        else setList((current) => ({ ...current, status: "error" }));
      }
    },
    [kind, onUnauthorized],
  );

  useEffect(() => {
    setList({ items: [], nextCursor: null, status: "loading" });
    void load(applied);
    return () => request.current?.abort();
  }, [applied, load]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formError) return;
    setNotice(null);
    setApplied({ ...form });
  }

  /** 검색을 닫으면 조건을 비우고 최근 목록으로 돌아간다. */
  function toggleSearch() {
    if (searchOpen) {
      setForm(emptyAdminSearch);
      if (searchToQueryKey(applied) !== searchToQueryKey(emptyAdminSearch)) {
        setNotice(null);
        setApplied(emptyAdminSearch);
      }
    }
    setSearchOpen(!searchOpen);
  }

  async function loadMore() {
    if (!list.nextCursor || loadingMore) return;
    setLoadingMore(true);
    await load(applied, list.nextCursor);
    setLoadingMore(false);
  }

  function finishDelete(item: AdminResourceItem, outcome: AdminDeleteOutcome) {
    setDeleting(null);
    setList((current) => ({
      ...current,
      items: current.items.filter((entry) => entry.id !== item.id),
    }));
    if (outcome.kind === "missing") {
      setNotice(`이미 없는 항목입니다: ${item.name}`);
    } else if (!outcome.response.disconnected) {
      setNotice(
        `삭제했습니다: ${item.name}. 실시간 접속은 끊지 못했지만 다시 들어올 수는 없습니다.`,
      );
    } else {
      setNotice(`삭제했습니다: ${item.name}`);
    }
    onDeleted();
  }

  return (
    <section aria-labelledby="admin-list-title" className="grid gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2
          className="m-0 text-base font-semibold text-foreground"
          id="admin-list-title"
        >
          {labels.title}
        </h2>
        <Button
          aria-controls="admin-list-search"
          aria-expanded={searchOpen}
          onClick={toggleSearch}
          size="sm"
          type="button"
          variant="ghost"
        >
          검색
          <ChevronDown
            className={
              searchOpen
                ? "rotate-180 transition-transform"
                : "transition-transform"
            }
          />
        </Button>
      </div>
      {searchOpen ? (
        <form
          className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-end"
          id="admin-list-search"
          onSubmit={search}
        >
          <Label>
            이름
            <Input
              autoFocus
              maxLength={80}
              onChange={(event) => setForm({ ...form, q: event.target.value })}
              type="search"
              value={form.q}
            />
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <Label>
              시작일
              <Input
                max={form.to || undefined}
                onChange={(event) =>
                  setForm({ ...form, from: event.target.value })
                }
                type="date"
                value={form.from}
              />
            </Label>
            <Label>
              종료일
              <Input
                min={form.from || undefined}
                onChange={(event) =>
                  setForm({ ...form, to: event.target.value })
                }
                type="date"
                value={form.to}
              />
            </Label>
          </div>
          <Button disabled={Boolean(formError)} type="submit" variant="outline">
            검색
          </Button>
        </form>
      ) : null}
      {searchOpen && formError ? (
        <p className="m-0 text-[13px] leading-5 text-destructive" role="alert">
          {formError}
        </p>
      ) : null}
      {notice ? (
        <p
          aria-live="polite"
          className="m-0 text-[13px] leading-5 text-muted-foreground"
        >
          {notice}
        </p>
      ) : null}
      {list.status === "error" && list.items.length === 0 ? (
        <p className="m-0 text-[13px] leading-5 text-muted-foreground">
          목록을 불러오지 못했습니다.
        </p>
      ) : list.status === "loading" ? (
        <p className="m-0 text-[13px] leading-5 text-muted-foreground">
          불러오는 중
        </p>
      ) : list.items.length === 0 ? (
        <p className="m-0 text-[13px] leading-5 text-muted-foreground">
          결과가 없습니다.
        </p>
      ) : (
        <ul className="m-0 grid list-none border-t border-border p-0">
          {list.items.map((item) => (
            <ResourceRow
              item={item}
              key={item.id}
              onCopied={setNotice}
              onDelete={() => setDeleting(item)}
            />
          ))}
        </ul>
      )}
      {list.nextCursor && list.status === "ready" ? (
        <Button
          disabled={loadingMore}
          onClick={loadMore}
          type="button"
          variant="outline"
        >
          {loadingMore ? "불러오는 중" : "더 보기"}
        </Button>
      ) : null}
      {deleting ? (
        <AdminDeleteDialog
          item={deleting}
          onClose={() => setDeleting(null)}
          onDone={(outcome) => finishDelete(deleting, outcome)}
          onUnauthorized={onUnauthorized}
        />
      ) : null}
    </section>
  );
}

function searchToQueryKey(form: AdminSearchForm) {
  return JSON.stringify(searchToQuery(form));
}

function ResourceRow({
  item,
  onCopied,
  onDelete,
}: {
  item: AdminResourceItem;
  onCopied: (message: string) => void;
  onDelete: () => void;
}) {
  const { editCode, viewCode } = item;

  async function copy(code: string, label: string) {
    await copyText(adminResourceLink(item.kind, code, window.location.origin));
    onCopied(`${label}를 복사했습니다: ${item.name}`);
  }

  return (
    <li className="flex items-center justify-between gap-4 border-b border-border py-2">
      <div className="grid min-w-0 gap-1">
        <p className="m-0 truncate text-sm font-medium text-foreground">
          {item.name}
        </p>
        <p className="m-0 text-[13px] leading-5 text-muted-foreground tabular-nums">
          {formatKstDateTime(item.createdAt)} ·{" "}
          {item.used ? "결과 있음" : "결과 없음"}
        </p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={`${item.name} 관리`}
            className="size-10"
            size="icon"
            type="button"
            variant="ghost"
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {editCode ? (
            <DropdownMenuItem onSelect={() => void copy(editCode, "편집 링크")}>
              <Copy />
              편집 링크 복사
            </DropdownMenuItem>
          ) : null}
          {viewCode ? (
            <DropdownMenuItem onSelect={() => void copy(viewCode, "보기 링크")}>
              <Copy />
              보기 링크 복사
            </DropdownMenuItem>
          ) : null}
          {editCode || viewCode ? <DropdownMenuSeparator /> : null}
          <DropdownMenuItem onSelect={onDelete}>
            <Trash2 />
            삭제
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
