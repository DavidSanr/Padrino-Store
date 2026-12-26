// Padrino Store — the ROMs tab: a game downloaded straight into the folder the console's emulator
// (or a recompiled title beside it) reads, so no PC and no file shuffling are needed. The file is
// downloaded by the normal queue and moved out of its download folder as soon as it is whole.
import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { useEffect, useRef, useState } from 'react';
import { URLDialog } from '../downloads/URLDialog.jsx';
import { useT } from '../i18n/index.js';
import { cancellation } from '../state/download-sources.js';
import { downloadRoot } from '../state/download-root.js';
import { downloadQueue, storageRoots } from '../state/downloads.js';
import { formatOf, linkGame, linkRelease } from '../state/link-download.js';
import { PLATFORMS, installName, search, targetFolder } from '../state/roms.js';
import { formatBytes } from '../state/size.js';
import { Button2 } from '../ui/Button.jsx';
import { ButtonHints } from '../ui/ButtonHints.jsx';
import { FocusRing } from '../ui/FocusRing.jsx';
import { Icon } from '../ui/Icon.jsx';
import { HINT } from '../ui/Legend.jsx';
import { Spinner } from '../ui/Spinner.jsx';
import { colors } from '../ui/colors.js';
import { GUTTER, HAIRLINE, RADIUS_PILL, SEGMENT_H } from '../ui/tokens.js';
import { FileSystem, FocusScope, Http, ScrollView, Text, View, useIsFocused } from '@ps5-react/core';

  var HINTS = [HINT.select, HINT.back, HINT.sections];
  var PLACEHOLDER = "roms.search.placeholder";
  // The states a job reaches once its file (or its unpacked contents) exist on disk.
  var READY = ["file-downloaded", "downloaded", "extracted"];

  function PlatformTab({ platform, current, onPress }) {
    const t2 = useT();
    const focused = useIsFocused();
    return /* @__PURE__ */ (0, jsxs)(View, { focusKey: `roms:tab:${platform.key}`, onPress, style: (_state) => [
      { position: "relative", height: SEGMENT_H, flexDirection: "row", alignItems: "center", borderRadius: RADIUS_PILL, paddingHorizontal: 20 },
      current ? { backgroundColor: colors.accent } : _state.focused ? { backgroundColor: colors.surface2 } : null
    ], children: [
      /* @__PURE__ */ (0, jsx)(FocusRing, { round: "md" }),
      /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 19, fontWeight: 600, color: current ? colors.accentFg : focused ? colors.fg : colors.muted, numberOfLines: 1 }, children: t2(platform.label) })
    ] });
  }

  function RomRow({ row, busy, onPress }) {
    const focused = useIsFocused();
    return /* @__PURE__ */ (0, jsxs)(View, {
      focusKey: `roms:${row.item}:${row.name}`,
      onPress,
      style: (_state) => [{ position: "relative", flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 13 }, _state.focused ? { backgroundColor: "#26231f" } : null],
      children: [
        /* @__PURE__ */ (0, jsx)(FocusRing, {}),
        /* @__PURE__ */ (0, jsx)(Icon, { name: "chip", size: 18, color: focused ? colors.accent : colors.subtle }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { flex: 1, fontFamily: "Inter-Regular", fontSize: 22, color: "#f5f1ea", numberOfLines: 1, ellipsizeMode: "tail" }, children: installName(row.name).replace(/\.[a-z0-9]+$/i, "") }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 19, color: colors.muted }, children: row.size ? formatBytes(row.size) : "" }),
        busy ? /* @__PURE__ */ (0, jsx)(Spinner, { size: 20 }) : /* @__PURE__ */ (0, jsx)(Icon, { name: "download", size: 18, color: focused ? colors.fg : colors.subtle })
      ]
    });
  }

  function RomsScreen({ onBack, onOpenDownloads }) {
    const t2 = useT();
    const [platform, setPlatform] = (0, useState)(PLATFORMS[0].key);
    const [query, setQuery] = (0, useState)("");
    const [asking, setAsking] = (0, useState)(false);
    const [rows, setRows] = (0, useState)([]);
    const [busy, setBusy] = (0, useState)(false);
    const [notice, setNotice] = (0, useState)(null);
    const [pick, setPick] = (0, useState)(null);
    const [pending, setPending] = (0, useState)({});
    const cache = useRef(/* @__PURE__ */ new Map());
    const active = useRef(null);
    // The jobs this screen queued: id -> { name, folder }, moved out of the download folder once whole.
    const tracked = useRef(/* @__PURE__ */ new Map());
    const current2 = PLATFORMS.find((item) => item.key === platform) ?? PLATFORMS[0];

    const folder = () => targetFolder(current2, FileSystem);

    const run = async (text) => {
      active.current?.cancel();
      const request = cancellation();
      active.current = request;
      setBusy(true);
      setNotice(null);
      try {
        const found = await search(current2, text, { http: Http, signal: request.signal, cache: cache.current });
        if (!request.signal.aborted) setRows(found);
      } catch (error) {
        if (!request.signal.aborted) {
          setRows([]);
          setNotice({ kind: "error", text: /Cancelled/.test(error.message) ? "" : t2("roms.loadFailed") });
        }
      } finally {
        if (!request.signal.aborted) setBusy(false);
      }
    };

    const submitQuery = (value) => {
      const text = (Array.isArray(value) ? value[0] : String(value ?? "")).trim();
      if (!text) return;
      setQuery(text);
      void run(text);
    };

    useEffect(() => {
      setRows([]);
      setNotice(null);
      setQuery("");
      return () => active.current?.cancel();
    }, [platform]);

    // A finished ROM is moved where the emulator reads it, then its row leaves the queue.
    useEffect(() => {
      let off = null;
      try {
        off = downloadQueue().subscribe(async (jobs) => {
          for (const [id, entry] of tracked.current) {
            const job = jobs.find((item) => item.id === id);
            if (!job) continue;
            if (job.state === "failed" || job.state === "cancelled") {
              tracked.current.delete(id);
              setNotice({ kind: "error", text: job.error || "" });
              continue;
            }
            if (!READY.includes(job.state)) continue;
            tracked.current.delete(id);
            try {
              const source = job.state === "extracted" && job.output ? null : job.downloadDestination || job.artifact?.destination;
              FileSystem.mkdir(entry.folder, { recursive: true });
              if (source) FileSystem.rename(source, `${entry.folder}/${entry.name}`);
              // An unpacked archive leaves a folder: each of its files is moved, then the folder goes.
              else for (const file of FileSystem.readDir(job.output) ?? []) {
                if (!file?.isFile) continue;
                FileSystem.rename(`${job.output}/${file.name}`, `${entry.folder}/${installName(file.name)}`);
              }
              setNotice({ kind: "ok", text: t2("roms.added", { folder: entry.folder }) });
              setPending((map) => ({ ...map, [entry.original]: false }));
              } catch (error) {
              setNotice({ kind: "error", text: error.message });
            }
          }
        });
      } catch {
      }
      return () => off?.();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const enqueue = (row) => {
      setPick(null);
      setNotice(null);
      try {
        const name = installName(row.name);
        const root2 = downloadRoot() ?? storageRoots()[0];
        const release = linkRelease({ url: row.url, filename: name, title: row.name });
        release.format = formatOf(name);
        const id = downloadQueue().enqueue(linkGame(row.name), release, root2);
        tracked.current.set(id, { name, original: row.name, folder: folder() });
        setPending((map) => ({ ...map, [row.name]: true }));
        setNotice({ kind: "ok", text: t2("roms.added", { folder: folder() }) });
        
      } catch (error) {
        setNotice({ kind: "error", text: error.message });
      }
    };

    const back2 = () => {
      onBack();
      return true;
    };

    return /* @__PURE__ */ (0, jsx)(FocusScope, { autoFocus: true, onBack: back2, children: /* @__PURE__ */ (0, jsxs)(View, { style: { flex: 1 }, children: [
      /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: GUTTER, paddingTop: 40, paddingBottom: 16 }, children: [
        /* @__PURE__ */ (0, jsxs)(View, { style: { flex: 1, gap: 4 }, children: [
          /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", alignItems: "center", gap: 14 }, children: [
            /* @__PURE__ */ (0, jsx)(Icon, { name: "chip", size: 22, color: colors.accent }),
            /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 36, fontWeight: 600, color: "#f5f1ea", lineHeight: 48, letterSpacing: -1 }, children: t2("roms.title") })
          ] }),
          /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 20, color: "#6e675e", numberOfLines: 2, ellipsizeMode: "tail", lineHeight: 28 }, children: t2("roms.lead") })
        ] }),
        /* @__PURE__ */ (0, jsxs)(View, { style: { alignItems: "flex-end", gap: 10 }, children: [
          /* @__PURE__ */ (0, jsx)(Button2, { size: "sm", variant: "outline", icon: "download", label: t2("downloads.title"), onPress: onOpenDownloads }),
          /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 19, color: colors.muted, numberOfLines: 1 }, children: t2("roms.folder", { folder: folder() }) })
        ] })
      ] }),
      /* @__PURE__ */ (0, jsx)(View, { style: { height: 1, marginHorizontal: GUTTER, backgroundColor: HAIRLINE } }),
      /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", gap: 8, paddingHorizontal: GUTTER, paddingTop: 14, paddingBottom: 12, flexWrap: "wrap" }, children: [
        PLATFORMS.map((item) => /* @__PURE__ */ (0, jsx)(PlatformTab, { platform: item, current: item.key === platform, onPress: () => setPlatform(item.key) }, item.key))
      ] }),
      /* @__PURE__ */ (0, jsxs)(View, {
        focusKey: "roms:query",
        autoFocus: true,
        onPress: () => setAsking(true),
        style: (_state) => [{ flexDirection: "row", alignItems: "center", gap: 14, marginHorizontal: GUTTER, height: 68, borderRadius: 12, backgroundColor: "#26231f", paddingHorizontal: 18 }, _state.focused ? { backgroundColor: "#302c27" } : null],
        children: [
          /* @__PURE__ */ (0, jsx)(FocusRing, {}),
          /* @__PURE__ */ (0, jsx)(Icon, { name: "search", size: 20, color: colors.subtle }),
          /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 22, color: query ? "#f5f1ea" : "#a39c92", numberOfLines: 1, ellipsizeMode: "tail" }, children: query || t2(PLACEHOLDER) })
        ]
      }),
      notice?.text ? /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: GUTTER, paddingTop: 12 }, children: [
        /* @__PURE__ */ (0, jsx)(Icon, { name: notice.kind === "error" ? "alert" : "circleCheck", size: 20, color: notice.kind === "error" ? colors.warn : colors.ok }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { flex: 1, fontFamily: "Inter-Regular", fontSize: 19, color: notice.kind === "error" ? colors.warn : colors.muted, numberOfLines: 3, lineHeight: 27 }, children: notice.text })
      ] }) : null,
      busy ? /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: GUTTER, paddingTop: 14 }, children: [
        /* @__PURE__ */ (0, jsx)(Spinner, { size: 24 }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 20, color: colors.muted }, children: t2("roms.searching") })
      ] }) : null,
      /* @__PURE__ */ (0, jsx)(View, { style: { flex: 1, paddingHorizontal: GUTTER, paddingTop: 12 }, children: /* @__PURE__ */ (0, jsx)(ScrollView, { style: { flex: 1 }, children: /* @__PURE__ */ (0, jsxs)(View, { style: { gap: 4, paddingBottom: 48 }, children: [
        rows.length ? /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 19, color: colors.subtle, paddingVertical: 6 }, children: t2("roms.count", { count: String(rows.length) }) }) : null,
        ...rows.map((row) => /* @__PURE__ */ (0, jsx)(RomRow, { row, busy: Boolean(pending[row.name]), onPress: () => setPick(row) }, `${row.item}/${row.name}`)),
        !rows.length && !busy && query ? /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 21, color: colors.muted, lineHeight: 30 }, children: t2("roms.empty") }) : null,
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 18, color: colors.subtle, lineHeight: 26, paddingTop: 10 }, children: t2("roms.hint") })
      ] }) }) }),
      /* @__PURE__ */ (0, jsx)(ButtonHints, { hints: HINTS }),
      asking ? /* @__PURE__ */ (0, jsx)(URLDialog, { title: t2(PLACEHOLDER), detail: t2("roms.lead"), initial: query, confirm: t2("hints.search"), submit: submitQuery, onClose: () => setAsking(false) }) : null,
      pick ? /* @__PURE__ */ (0, jsx)(FocusScope, { trap: true, autoFocus: true, onBack: () => { setPick(null); return true; }, children: /* @__PURE__ */ (0, jsx)(View, { style: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, alignItems: "center", justifyContent: "center", backgroundColor: "#121110f2" }, children: /* @__PURE__ */ (0, jsxs)(View, { style: { width: 1180, gap: 22, borderRadius: 18, borderWidth: 1, borderColor: "#e09f3e33", backgroundColor: "#1c1a17", padding: 44 }, children: [
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 34, color: "#f5f1ea", lineHeight: 46 }, children: t2("roms.confirm.title") }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 23, color: "#f5f1ea", numberOfLines: 2, ellipsizeMode: "tail", lineHeight: 33 }, children: installName(pick.name) }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 21, color: "#a39c92", numberOfLines: 4, ellipsizeMode: "tail", lineHeight: 31 }, children: t2("roms.confirm.body", { folder: folder() }) }),
        /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", gap: 12 }, children: [
          /* @__PURE__ */ (0, jsx)(Button2, { variant: "primary", label: t2("roms.get"), onPress: () => enqueue(pick) }),
          /* @__PURE__ */ (0, jsx)(Button2, { variant: "outline", label: t2("urlDialog.cancel"), onPress: () => setPick(null) })
        ] })
      ] }) }) }) : null
    ] }) });
  }

export { RomsScreen };
