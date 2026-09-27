import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useMenuTracking } from "../use-menu-tracking";

/*
 * Chosen (Harvest, July 2011): the web builds its own dropdown.
 *
 * A 2011 checkout form with the classic Chosen single select, styled with the
 * values from chosen.css (1.0 naming, same look as the Dec 2011 redesign): a
 * 23px gradient field with a 5px radius and the gray ▼ sprite, the #5897FB
 * focus border, and a drop that hangs off the field with its own search box.
 * Typing filters live: an option matches when it (or any word in it) starts
 * with what you typed, and the first occurrence gets 0.9's pale-yellow
 * #FEFFDE highlight (the underline only arrived with 1.0 in 2013). The country
 * list is the one on the July 2011 demo page, United States and United
 * Kingdom pinned on top and all. Everything is instant, as it was.
 */

const COUNTRIES = [
  "United States", "United Kingdom", "Afghanistan", "Albania", "Algeria", "American Samoa", "Andorra",
  "Angola", "Anguilla", "Antarctica", "Antigua and Barbuda", "Argentina", "Armenia", "Aruba", "Australia",
  "Austria", "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize",
  "Benin", "Bermuda", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Bouvet Island",
  "Brazil", "British Indian Ocean Territory", "Brunei Darussalam", "Bulgaria", "Burkina Faso", "Burundi",
  "Cambodia", "Cameroon", "Canada", "Cape Verde", "Cayman Islands", "Central African Republic", "Chad",
  "Chile", "China", "Christmas Island", "Cocos (Keeling) Islands", "Colombia", "Comoros", "Congo",
  "Congo, The Democratic Republic of The", "Cook Islands", "Costa Rica", "Cote D'ivoire", "Croatia",
  "Cuba", "Cyprus", "Czech Republic", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador",
  "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Ethiopia",
  "Falkland Islands (Malvinas)", "Faroe Islands", "Fiji", "Finland", "France", "French Guiana",
  "French Polynesia", "French Southern Territories", "Gabon", "Gambia", "Georgia", "Germany", "Ghana",
  "Gibraltar", "Greece", "Greenland", "Grenada", "Guadeloupe", "Guam", "Guatemala", "Guinea",
  "Guinea-bissau", "Guyana", "Haiti", "Heard Island and Mcdonald Islands",
  "Holy See (Vatican City State)", "Honduras", "Hong Kong", "Hungary", "Iceland", "India", "Indonesia",
  "Iran, Islamic Republic of", "Iraq", "Ireland", "Israel", "Italy", "Jamaica", "Japan", "Jordan",
  "Kazakhstan", "Kenya", "Kiribati", "Korea, Democratic People's Republic of", "Korea, Republic of",
  "Kuwait", "Kyrgyzstan", "Lao People's Democratic Republic", "Latvia", "Lebanon", "Lesotho", "Liberia",
  "Libyan Arab Jamahiriya", "Liechtenstein", "Lithuania", "Luxembourg", "Macao",
  "Macedonia, The Former Yugoslav Republic of", "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali",
  "Malta", "Marshall Islands", "Martinique", "Mauritania", "Mauritius", "Mayotte", "Mexico",
  "Micronesia, Federated States of", "Moldova, Republic of", "Monaco", "Mongolia", "Montenegro",
  "Montserrat", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands",
  "Netherlands Antilles", "New Caledonia", "New Zealand", "Nicaragua", "Niger", "Nigeria", "Niue",
  "Norfolk Island", "Northern Mariana Islands", "Norway", "Oman", "Pakistan", "Palau",
  "Palestinian Territory, Occupied", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines",
  "Pitcairn", "Poland", "Portugal", "Puerto Rico", "Qatar", "Reunion", "Romania", "Russian Federation",
  "Rwanda", "Saint Helena", "Saint Kitts and Nevis", "Saint Lucia", "Saint Pierre and Miquelon",
  "Saint Vincent and The Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia",
  "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia",
  "Solomon Islands", "Somalia", "South Africa", "South Georgia and The South Sandwich Islands",
  "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Svalbard and Jan Mayen", "Swaziland",
  "Sweden", "Switzerland", "Syrian Arab Republic", "Taiwan, Republic of China", "Tajikistan",
  "Tanzania, United Republic of", "Thailand", "Timor-leste", "Togo", "Tokelau", "Tonga",
  "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Turks and Caicos Islands", "Tuvalu",
  "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States",
  "United States Minor Outlying Islands", "Uruguay", "Uzbekistan", "Vanuatu", "Venezuela", "Viet Nam",
  "Virgin Islands, British", "Virgin Islands, U.S.", "Wallis and Futuna", "Western Sahara", "Yemen",
  "Zambia", "Zimbabwe",
] as const;

// Sized to the resting form (23px above and below) so it centers like every
// other scene. The open drop hangs past the bottom edge, over the caption.
export const CHOSEN_SIZE = { width: 420, height: 210 };

const ID = "chosen";
const WIDTH = 350; // style="width:350px" on the demo's <select>
const ROW_H = 25; // li: padding 5px 6px, line-height 15px
const MAX_H = 240; // .chosen-results max-height

const PAGE_FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/* ─── winnow_results (Chosen 1.0) ─────────────────────────────────────────── */

interface Result {
  /** Index into COUNTRIES. */
  index: number;
  /** Start of the underlined <em>, or -1 when nothing was typed. */
  em: number;
}

const ALL: Result[] = COUNTRIES.map((_, index) => ({ index, em: -1 }));

function winnow(raw: string): { results: Result[]; term: string } {
  const term = raw.trim();
  if (!term) return { results: ALL, term };
  const escaped = term.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
  const anchored = new RegExp(`^${escaped}`, "i");
  const anywhere = new RegExp(escaped, "i");
  const results: Result[] = [];
  COUNTRIES.forEach((text, index) => {
    // search_string_match: the whole text, or (enable_split_word_search) any word.
    const found =
      anchored.test(text) ||
      ((text.includes(" ") || text.startsWith("[")) &&
        text
          .replace(/\[|\]/g, "")
          .split(" ")
          .some((part) => anchored.test(part)));
    if (found) results.push({ index, em: text.search(anywhere) });
  });
  return { results, term };
}

/* ─── Sprite glyphs, redrawn from chosen-sprite.png (fitted to its alpha) ── */

/** The 18×23 `div b` over the field's right edge: ▼ closed, ▲ with the drop. */
function Arrow({ up }: { up: boolean }) {
  return (
    <svg aria-hidden width={18} height={23} viewBox="0 0 18 23" className="absolute top-0 right-0">
      <path d={up ? "M2 13.9H9L5.5 8.8Z" : "M2.1 9H8.9L5.5 14.2Z"} fill="#888" />
    </svg>
  );
}

/** The magnifier, right-aligned in the search box and shifted up 20px. */
function Magnifier() {
  return (
    <svg aria-hidden width={52} height={17} viewBox="0 20 52 17" className="pointer-events-none absolute top-px right-px">
      <circle cx={38.8} cy={29.4} r={3.7} fill="none" stroke="#888" strokeWidth={1.7} />
      <path d="M41 31.6L45.5 35.9" stroke="#888" strokeWidth={2.2} strokeLinecap="round" />
    </svg>
  );
}

/* ─── A 2011 form around it ───────────────────────────────────────────────── */

/** Bootstrap 1.x (August 2011) text inputs: 1px #ccc, 3px radius, blue glow on focus. */
function TextInput({ id, width }: { id: string; width: number }) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      id={id}
      type="text"
      autoComplete="off"
      data-1p-ignore=""
      data-lpignore="true"
      data-bwignore=""
      data-form-type="other"
      spellCheck={false}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        display: "block",
        width,
        height: 28,
        boxSizing: "border-box",
        padding: 4,
        font: `13px/18px ${PAGE_FONT}`,
        color: "#808080",
        background: "#fff",
        border: `1px solid ${focused ? "rgba(82, 168, 236, 0.8)" : "#ccc"}`,
        borderRadius: 3,
        outline: 0,
        boxShadow: focused
          ? "inset 0 1px 3px rgba(0, 0, 0, 0.1), 0 0 8px rgba(82, 168, 236, 0.6)"
          : "inset 0 1px 3px rgba(0, 0, 0, 0.1)",
        transition: "border-color 0.2s linear, box-shadow 0.2s linear",
      }}
    />
  );
}

const label: CSSProperties = {
  display: "block",
  marginBottom: 5,
  font: `bold 13px/18px ${PAGE_FONT}`,
  color: "#404040",
};

/** Address forms of the day relabeled the postal code for a few countries. */
function postalLabel(country: string | null) {
  if (country === "United States") return "ZIP code";
  if (country === "United Kingdom" || country === "Australia") return "Postcode";
  return "Postal code";
}

/* ─── Scene ───────────────────────────────────────────────────────────────── */

export function ChosenScene() {
  const uid = useId();
  const inputId = `${uid}-country`;
  const [value, setValue] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const { results, term } = winnow(query);
  const selectedAt = value === null ? -1 : results.findIndex((r) => r.index === value);
  /** winnow_results_set_highlight: the selected result if shown, else the first. */
  const bestHighlight = (list: Result[]) => {
    const at = value === null ? -1 : list.findIndex((r) => r.index === value);
    return at !== -1 ? at : list.length ? 0 : null;
  };

  const { rootRef, state, triggerProps, menuProps, itemProps, openMenu, choose, close, setHighlight } =
    useMenuTracking<HTMLDivElement>({
      sticky: true,
      keyboard: true,
      itemCount: () => results.length,
      initialHighlight: () => (selectedAt !== -1 ? selectedAt : results.length ? 0 : null),
      onChoose: (_, i) => {
        const picked = results[i];
        if (!picked) return;
        setValue(picked.index);
        setQuery(""); // result_select clears the search field
      },
    });

  const open = state.menu === ID;
  const highlight = open ? state.highlight : null;

  // result_do_highlight: scroll just enough to show the highlighted row.
  useEffect(() => {
    const list = listRef.current;
    if (!list || highlight === null) return;
    const row = list.children[highlight] as HTMLElement | undefined;
    if (!row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (bottom >= list.scrollTop + MAX_H) list.scrollTop = Math.max(bottom - MAX_H, 0);
    else if (top < list.scrollTop) list.scrollTop = top;
  }, [highlight, term]);

  const trigger = triggerProps(ID);
  const country = value === null ? null : COUNTRIES[value];

  // .chosen-single in its three looks: at rest, focused, and with the drop.
  const single: CSSProperties = {
    position: "relative",
    display: "block",
    overflow: "hidden",
    height: 23,
    padding: "0 0 0 8px",
    border: `1px solid ${active && !open ? "#5897fb" : "#aaa"}`,
    borderRadius: open ? "5px 5px 0 0" : 5,
    backgroundColor: "#fff",
    backgroundImage: open
      ? "linear-gradient(#eee 20%, #fff 80%)"
      : "linear-gradient(#fff 20%, #f6f6f6 50%, #eee 52%, #f4f4f4 100%)",
    backgroundClip: "padding-box",
    boxShadow: open
      ? "0 1px 0 #fff inset"
      : active
        ? "0 0 5px rgba(0, 0, 0, 0.3)"
        : "0 0 3px #fff inset, 0 1px 1px rgba(0, 0, 0, 0.1)",
    color: country ? "#444" : "#999",
    whiteSpace: "nowrap",
    lineHeight: "24px",
    textDecoration: "none",
    cursor: "pointer",
  };

  return (
    <div
      className="relative select-none"
      style={{ width: CHOSEN_SIZE.width, height: CHOSEN_SIZE.height, font: `13px/18px ${PAGE_FONT}`, color: "#404040" }}
    >
      <div className="absolute" style={{ left: 35, top: 23, width: WIDTH }}>
        <label htmlFor={inputId} style={label}>
          Country
        </label>

        {/* .chosen-container */}
        <div ref={rootRef} className="relative" style={{ width: WIDTH, fontSize: 13, zIndex: 2 }}>
          <a
            {...trigger}
            role="combobox"
            tabIndex={-1}
            aria-expanded={open}
            aria-controls={`${uid}-results`}
            aria-label="Country"
            className="touch-none"
            style={single}
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              // container_mousedown: the drop opens on press, focus lives in
              // the search field.
              trigger.onPointerDown(e);
              inputRef.current?.focus({ preventScroll: true });
            }}
          >
            <span
              style={{ display: "block", overflow: "hidden", marginRight: 26, textOverflow: "ellipsis", whiteSpace: "nowrap" }}
            >
              {country ?? "Choose a Country..."}
            </span>
            <Arrow up={open} />
          </a>

          {/* .chosen-drop — Chosen parks it at left:-9999px when closed; here
              it just hides, so the search field can keep the focus. */}
          <div
            {...menuProps(ID)}
            role="presentation"
            className="absolute left-0"
            style={{
              top: "100%",
              marginTop: -1,
              width: "100%",
              boxSizing: "border-box",
              zIndex: 1010,
              border: "1px solid #aaa",
              borderTop: 0,
              borderRadius: "0 0 4px 4px",
              background: "#fff",
              backgroundClip: "padding-box",
              boxShadow: "0 4px 5px rgba(0, 0, 0, 0.15)",
              opacity: open ? 1 : 0,
              pointerEvents: open ? undefined : "none",
            }}
          >
            <div className="relative" style={{ margin: 0, padding: "3px 4px", whiteSpace: "nowrap", zIndex: 1010 }}>
              <input
                ref={inputRef}
                id={inputId}
                type="text"
                autoComplete="off"
                data-1p-ignore=""
                data-lpignore="true"
                data-bwignore=""
                data-form-type="other"
                spellCheck={false}
                aria-autocomplete="list"
                aria-controls={`${uid}-results`}
                value={query}
                onFocus={() => setActive(true)}
                onBlur={() => setActive(false)}
                onChange={(e) => {
                  // keyup → results_search: filter, show the drop, re-highlight.
                  const next = e.target.value;
                  setQuery(next);
                  const h = bestHighlight(winnow(next).results);
                  if (!open) openMenu(ID, h);
                  if (open || h === null) setHighlight(h);
                }}
                onKeyDown={(e) => {
                  if (!open) {
                    // keydown_arrow / keyup_arrow: arrows show the results.
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      e.stopPropagation();
                      openMenu(ID);
                    }
                    return;
                  }
                  if (e.key === "ArrowUp" && (state.highlight === 0 || state.highlight === null)) {
                    // Up from the first result closes the drop.
                    e.preventDefault();
                    e.stopPropagation();
                    if (state.highlight === 0) close();
                  } else if (e.key === "Tab" && state.highlight !== null) {
                    // Tab picks the highlighted result, then moves on.
                    choose(ID, state.highlight);
                  }
                }}
                style={{
                  boxSizing: "border-box",
                  display: "block",
                  margin: "1px 0",
                  padding: "4px 20px 4px 5px",
                  width: "100%",
                  height: "auto",
                  outline: 0,
                  border: "1px solid #aaa",
                  borderRadius: 0,
                  background: "#fff linear-gradient(#eee 1%, #fff 15%)",
                  font: "13px sans-serif",
                  lineHeight: "normal",
                  color: "#404040",
                  userSelect: "text",
                }}
              />
              <div className="pointer-events-none absolute" style={{ left: 4, right: 4, top: 4, bottom: 4 }}>
                <Magnifier />
              </div>
            </div>

            {open && (
              <ul
                ref={listRef}
                id={`${uid}-results`}
                role="listbox"
                onMouseDown={(e) => e.preventDefault()}
                className="relative"
                style={{ overflowX: "hidden", overflowY: "auto", margin: "0 4px 4px 0", padding: "0 0 0 4px", maxHeight: MAX_H }}
              >
                {results.length ? (
                  results.map((r, i) => {
                    const text = COUNTRIES[r.index];
                    const lit = highlight === i;
                    return (
                      <li
                        key={r.index}
                        {...itemProps(i)}
                        role="option"
                        aria-selected={r.index === value}
                        style={{
                          margin: 0,
                          padding: "5px 6px",
                          listStyle: "none",
                          lineHeight: "15px",
                          height: ROW_H,
                          boxSizing: "border-box",
                          whiteSpace: "nowrap",
                          cursor: "pointer",
                          color: lit ? "#fff" : undefined,
                          backgroundColor: lit ? "#3875d7" : undefined,
                          backgroundImage: lit ? "linear-gradient(#3875d7 20%, #2a62bc 90%)" : undefined,
                        }}
                      >
                        {r.em === -1 ? (
                          text
                        ) : (
                          <>
                            {text.slice(0, r.em)}
                            <em style={{ fontStyle: "normal", background: lit ? "transparent" : "#feffde" }}>
                              {text.slice(r.em, r.em + term.length)}
                            </em>
                            {text.slice(r.em + term.length)}
                          </>
                        )}
                      </li>
                    );
                  })
                ) : (
                  <li style={{ margin: 0, padding: "5px 6px", listStyle: "none", lineHeight: "15px", background: "#f4f4f4" }}>
                    No results match &quot;<span>{term}</span>&quot;
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>

        {/* The rest of the form, for the drop to float over. */}
        <div className="flex" style={{ gap: 16, marginTop: 18 }}>
          <div>
            <label htmlFor={`${uid}-city`} style={label}>
              City
            </label>
            <TextInput id={`${uid}-city`} width={214} />
          </div>
          <div>
            <label htmlFor={`${uid}-postal`} style={label}>
              {postalLabel(country)}
            </label>
            <TextInput id={`${uid}-postal`} width={120} />
          </div>
        </div>
        <button
          type="button"
          style={{
            marginTop: 20,
            padding: "5px 14px 6px",
            font: `13px ${PAGE_FONT}`,
            lineHeight: "normal",
            color: "#fff",
            textShadow: "0 -1px 0 rgba(0, 0, 0, 0.25)",
            backgroundColor: "#0064cd",
            backgroundImage: "linear-gradient(#049cdb, #0064cd)",
            border: "1px solid",
            borderColor: "#0064cd #0064cd #003f81",
            borderRadius: 4,
            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 1px 2px rgba(0, 0, 0, 0.05)",
            cursor: "pointer",
          }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
