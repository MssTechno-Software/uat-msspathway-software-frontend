import { useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { FiArrowLeft, FiMenu, FiSearch, FiX } from "react-icons/fi";

/* ---------- Header place for a page's own search and buttons ---------- */

const tabletUp = window.matchMedia("(min-width: 48rem)");
const watchers = new Set();
let headerActions = null;

const setHeaderActions = (element) => {
    headerActions = element;
    watchers.forEach((update) => update());
};

const watchHeader = (update) => {
    watchers.add(update);
    tabletUp.addEventListener("change", update);

    return () => {
        watchers.delete(update);
        tabletUp.removeEventListener("change", update);
    };
};

// The place in the phone header, or null on tablets and laptops.
const usePhoneHeader = () =>
    useSyncExternalStore(watchHeader, () =>
        tabletUp.matches ? null : headerActions
    );

const focusInput = (box) => box?.querySelector("input")?.focus();

/* Shows its content in the header on phones, and in the page elsewhere. */
export function InMobileHeader({ children }) {
    const header = usePhoneHeader();

    return header ? createPortal(children, header) : children;
}

/* Turns a page's search box into a header search icon on phones. */
export function MobileHeaderSearch({ active, children }) {
    const header = usePhoneHeader();
    const [open, setOpen] = useState(false);
    const place = useRef(null);

    // Hide the keyboard and move down to the results when they are off screen.
    const showResults = () => {
        document.activeElement?.blur();

        if (place.current?.getBoundingClientRect().top > 300) {
            place.current.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    };

    if (!header) return children;

    const search = (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-expanded={open}
                aria-label="Open search"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 cursor-pointer"
            >
                <FiSearch size={18} />

                {/* A search is still filtering the page. */}
                {active && (
                    <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[#301E0F] bg-green-400" />
                )}
            </button>

            {open && (
                <div
                    onSubmit={showResults}
                    onKeyDown={(event) => {
                        if (event.key === "Escape") setOpen(false);
                    }}
                    className="absolute inset-0 z-10 flex items-center gap-1 bg-[#301E0F] pl-1 pr-3"
                >
                    <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Close search"
                        className="flex h-11 w-10 shrink-0 items-center justify-center cursor-pointer"
                    >
                        <FiArrowLeft size={20} />
                    </button>

                    <div
                        ref={focusInput}
                        className="min-w-0 flex-1 text-slate-900 *:m-0! *:max-h-11 *:w-full! *:max-w-none! *:rounded-full! [&_input]:w-full! [&_input]:rounded-full! [&_input]:text-base!"
                    >
                        {children}
                    </div>
                </div>
            )}
        </>
    );

    return (
        <>
            {/* Marks where the search box is on larger screens. */}
            <span ref={place} className="absolute scroll-mt-44" />
            {createPortal(search, header)}
        </>
    );
}

/* Top bar for phones. It replaces the sidebar below the md breakpoint. */
function MobileHeader({ start, title, subtitle, open, onToggle }) {
    return (
        <header
            className="
                fixed inset-x-0 top-0 z-40
                flex h-14 items-center gap-3 px-3
                bg-[#301E0F] text-white shadow-md
                md:hidden
            "
        >
            {start}

            <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold leading-5">
                    {title}
                </p>

                <p className="truncate text-xs text-gray-300">
                    {subtitle}
                </p>
            </div>

            {/* Filled by the open page: search and notifications. */}
            <div
                ref={setHeaderActions}
                className={open ? "hidden" : "flex shrink-0 items-center gap-2"}
            />

            <button
                type="button"
                onClick={onToggle}
                aria-expanded={open}
                aria-label={open ? "Close menu" : "Open menu"}
                className="
                    flex h-11 w-11 shrink-0 items-center justify-center
                    rounded-xl bg-green-800 cursor-pointer
                "
            >
                {open ? <FiX size={22} /> : <FiMenu size={22} />}
            </button>
        </header>
    );
}

export default MobileHeader;
