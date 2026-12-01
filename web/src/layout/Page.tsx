import { cn } from "../lib/cn";
import { useEffect, type MouseEvent, type ReactNode } from "react";
import { BackIcon } from "../components/icons";
import { Link } from "../components/Link";
import { goBack, type Route } from "../router";
import { AccountMenu } from "./AccountMenu";
import { SearchField } from "./SearchField";
import { useIsDesktop } from "./viewport";

const HEADROW = "flex flex-wrap items-end justify-between gap-4 max-md:flex-nowrap max-md:items-center";
const TOOLBAR = "flex flex-wrap items-center gap-2 max-md:justify-between";

export interface PageProps {
  title: string;
  caption?: ReactNode;
  toolbar?: ReactNode;
  search?: boolean | { placeholder: string };
  back?: { to: Route; label: string };
  bleed?: boolean;
  wide?: boolean;
  narrow?: boolean;
  card?: boolean;
  bare?: boolean;
  children?: ReactNode;
}

export function Page({
  title,
  caption,
  toolbar,
  search,
  back,
  bleed = false,
  wide = false,
  narrow = false,
  card = false,
  bare = false,
  children,
}: PageProps) {
  const desktop = useIsDesktop();
  const hidden = bleed && !desktop;

  useEffect(() => {
    document.title = `${title} · Shelfmark`;
  }, [title]);

  const heading = (
    <div className="flex min-w-0 flex-col gap-1">
      <h1 className="font-book text-title leading-title font-semibold tracking-title max-md:text-title-phone max-md:leading-9">
        {title}
      </h1>
      {caption && <p className="text-body text-muted">{caption}</p>}
    </div>
  );

  return (
    <div
      className={cn(
        "flex flex-[1_0_auto] flex-col md:mx-auto md:w-full md:max-w-page md:gap-4 md:px-gutter-desktop md:pt-8 md:pb-12",
        wide && "md:max-w-none",
        narrow && "md:max-w-[1100px]",
      )}
    >
      {hidden ? (
        <h1 className="sr-only">{title}</h1>
      ) : (
        <header
          className={cn(
            "flex flex-col gap-2.5 max-md:px-gutter-phone max-md:pt-3.5 max-md:pb-3",
            card && "rounded-container bg-surface max-md:mb-2.5 max-md:rounded-t-none md:p-6",
          )}
        >
          {bare ? (
            <div className="flex items-center justify-between gap-4 md:mx-auto md:w-full md:max-w-[1020px]">
              {back && <BackLink to={back.to} label={back.label} />}
              {!desktop && <AccountMenu placement="header" />}
            </div>
          ) : (
            back && <BackLink to={back.to} label={back.label} />
          )}
          {bare ? null : desktop ? (
            <div className={HEADROW}>
              {heading}
              {toolbar && <div className={TOOLBAR}>{toolbar}</div>}
            </div>
          ) : (
            <>
              <div className={HEADROW}>
                {heading}
                <AccountMenu placement="header" />
              </div>
              {search && (
                <SearchField
                  placement="header"
                  placeholder={typeof search === "object" ? search.placeholder : "Search"}
                />
              )}
              {toolbar && <div className={TOOLBAR}>{toolbar}</div>}
            </>
          )}
        </header>
      )}
      <div
        className={cn(
          "max-md:px-gutter-phone max-md:pt-1 max-md:pb-6",
          hidden && "flex flex-[1_0_auto] flex-col max-md:p-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function BackLink({ to, label }: { to: Route; label: string }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goBack(to);
  };
  return (
    <Link
      to={to}
      className="-ml-2 inline-flex min-h-control items-center gap-1 self-start rounded-control px-2 text-meta font-semibold text-accent no-underline hover:bg-row-hover max-md:min-h-control-large max-md:text-body"
      onClick={onClick}
    >
      <BackIcon size={18} />
      {label}
    </Link>
  );
}
