import { FiSearch, FiX } from "react-icons/fi";
import { MobileHeaderSearch } from "./MobileHeader";

/*
  Search box for the HR pages. Typing only changes the text; onSearch runs on
  Enter or the search icon, and with an empty text when the search is cancelled.
*/
const SearchBox = ({
  value,
  appliedValue,
  placeholder,
  onChange,
  onSearch,
  className = "",
}) => (
  <MobileHeaderSearch active={Boolean(value || appliedValue)}>
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(value.trim());
      }}
      className={`flex h-10 items-center gap-2 rounded-full border border-[#D6DED6] bg-[#F8F6F2] px-3.5 transition hover:border-[#9DB89A] focus-within:border-[#4D8B4F] focus-within:ring-2 focus-within:ring-[#4D8B4F]/10 ${className}`}
    >
      <button
        type="submit"
        aria-label="Search"
        title="Search"
        className="shrink-0 cursor-pointer text-[#35733C] hover:text-green-800"
      >
        <FiSearch size={16} />
      </button>
      <input
        type="text"
        aria-label={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-[#68756C]"
      />
      {(value || appliedValue) && (
        <button
          type="button"
          aria-label="Cancel search"
          title="Cancel search"
          onClick={() => {
            onChange("");
            onSearch("");
          }}
          className="shrink-0 cursor-pointer text-slate-500 hover:text-slate-800"
        >
          <FiX size={16} />
        </button>
      )}
    </form>
  </MobileHeaderSearch>
);

export default SearchBox;
