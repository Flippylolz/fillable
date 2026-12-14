const paths = {
  bold: "M6 4h8a4 4 0 0 1 0 8H6z M6 12h9a4 4 0 0 1 0 8H6z",
  italic: "M10 4h9M5 20h9M15 4 9 20",
  underline: "M6 3v8a6 6 0 1 0 12 0V3M4 21h16",
  checkbox: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z M7 12l3 3 7-7",
  target: "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z M12 2v4m0 12v4M2 12h4m12 0h4 M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.1",
  user: "M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  lock: "M6 10h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z M7 10V7a5 5 0 0 1 10 0v3 M12 15v2",
  eye: "M2 12Q12 -4 22 12Q12 28 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  hidden: "M3 3l18 18 M6 6Q4 8 2 12Q9 23 17 17 M9 4.7Q16 2 22 12l-2.5 3.2 M9 9a4 4 0 0 0 6 6",
  next: "M4 12h16m-7-7 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z M2 12h20 M12 2C6 7 6 17 12 22 18 17 18 7 12 2Z",
  down: "m6 9 6 6 6-6",
  check: "m5 12 4 4L19 6",
  close: "M6 6l12 12M6 18 18 6",
  menu: "M3 5h18M3 12h18M3 19h18",
  panel: "M5 3h14q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V6q0-3 3-3Z M9 3v18",
  templates: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  document: "M14 2H6q-2 0-2 2v16q0 2 2 2h12q2 0 2-2V8z M14 2v6h6 M8 12h8 M8 16h6",
  edit: "m15 5 4 4 M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19z",
  trash: "M3 6h18 M9 6V3h6v3 M5 6l1 14q0 1 2 1h8q2 0 2-1l1-14 M10 10v7m4-7v7",
  storage: "M3 12l3-8h12l3 8v6q0 2-2 2H5q-2 0-2-2z M3 12h18 M7 16h.1m3 0h.1",
  logout: "M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5 M10 12h11m-5-5 5 5-5 5",
  upload: "M12 16V3m-6 6 6-6 6 6 M3 15v4q0 2 2 2h14q2 0 2-2v-4",
  download: "M12 3v13m-6-6 6 6 6-6 M3 15v4q0 2 2 2h14q2 0 2-2v-4",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z M16 16l5 5",
  refresh: "M3 4v6h6 M3 10a9 9 0 1 1 1 7",
  sort: "M7 3v18m-4-4 4 4 4-4 M17 21V3m-4 4 4-4 4 4",
  list: "M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13",
  print: "M6 9V3h12v6M6 17H3V9h18v8h-3 M6 14h12v7H6z M17 11.5h.2",
  history: "M3 3v6h6 M3 9a9.5 9.5 0 1 1 0 6 M12 7v5l3 2",
  undo: "M3 10h12a6 6 0 0 1 0 12h-2 M9 4l-6 6 6 6",
  redo: "M21 10H9a6 6 0 0 0 0 12h2 M15 4l6 6-6 6",
  settings: "M3 7h3m6 0h9M3 17h9m6 0h3 M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z M18 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  copy: "M9 8h10q2 0 2 2v9q0 2-2 2H9q-2 0-2-2v-9q0-2 2-2Z M3 16V5q0-2 2-2h10 M14 11v7m-3.5-3.5h7",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg className="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
