// Padrino Store — the debrid accounts a catalog link is converted through.
// The key is typed once (or the account is linked with a phone code) and kept in settings.json,
// outside the app image, so it survives closing, restarting and updating the store. Nothing leaves
// the console except the service's own API calls, made with the player's key.
import '../assets/Inter-Regular.ttf';
import { jsx, jsxs } from 'react/jsx-runtime';
import { useEffect, useRef, useState } from 'react';
import { URLDialog } from '../downloads/URLDialog.jsx';
import { useT } from '../i18n/index.js';
import { accountOf, createDeviceLogin, Expired } from '../state/device-login.js';
import { setService, setServices, useServices } from '../state/download-services.js';
import { Button2 } from './Button.jsx';
import { FocusRing } from './FocusRing.jsx';
import { Icon } from './Icon.jsx';
import { colors } from './colors.js';
import { HAIRLINE, RADIUS_CARD, ROW_H } from './tokens.js';
import { Http, ScrollView, Text, View } from '@ps5-react/core';

  var SERVICES = [
    { key: "realdebrid", name: "settings.debrid.realdebrid", detail: "settings.debrid.realdebridDetail", phone: true },
    { key: "torbox", name: "settings.debrid.torbox", detail: "settings.debrid.torboxDetail", phone: true },
    { key: "premiumize", name: "settings.debrid.premiumize", detail: "settings.debrid.premiumizeDetail", phone: false }
  ];

  var masked = (key) => key ? `${key.slice(0, 4)}…${key.slice(-4)}` : "";

  function ServiceRow({ service, key: saved, account, onKey, onPhone, onRemove, busy }) {
    const t2 = useT();
    const [focused, setFocused] = useState(false);
    const set = Boolean(saved);
    return /* @__PURE__ */ (0, jsxs)(View, { style: { gap: 10, paddingBottom: 18 }, children: [
      /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", gap: 16, alignItems: "flex-start", paddingVertical: 8 }, children: [
        /* @__PURE__ */ (0, jsx)(View, { style: { marginTop: 6, width: 10, height: 10, borderRadius: 5, backgroundColor: set ? colors.ok : HAIRLINE } }),
        /* @__PURE__ */ (0, jsxs)(View, { style: { flex: 1, gap: 3 }, children: [
          /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", alignItems: "center", gap: 12 }, children: [
            /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 22, fontWeight: 600, color: colors.fg }, children: t2(service.name) }),
            set ? /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 17, color: colors.muted }, children: masked(saved) }) : null
          ] }),
          /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 18, color: colors.muted, lineHeight: 26 }, children: t2(service.detail) }),
          account ? /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 17, color: account.ok ? colors.ok : colors.warn, lineHeight: 24 }, children: account.text }) : null
        ] })
      ] }),
      /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", gap: 10 }, children: [
        /* @__PURE__ */ (0, jsx)(Button2, { size: "sm", variant: set ? "secondary" : "primary", icon: "key", label: t2(set ? "settings.debrid.replace" : "settings.debrid.enter"), onPress: onKey, disabled: busy }),
        service.phone ? /* @__PURE__ */ (0, jsx)(Button2, { size: "sm", variant: "outline", icon: "smartphone", label: t2("settings.debrid.phone"), onPress: onPhone, disabled: busy }) : null,
        set ? /* @__PURE__ */ (0, jsx)(Button2, { size: "sm", variant: "ghost", icon: "trash", label: t2("settings.debrid.remove"), onPress: onRemove, disabled: busy }) : null
      ] })
    ] });
  }

  function PhoneLogin({ session, onClose }) {
    const t2 = useT();
    return /* @__PURE__ */ (0, jsxs)(View, { style: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, alignItems: "center", justifyContent: "center", backgroundColor: "#121110f2" }, children: [
      /* @__PURE__ */ (0, jsxs)(View, { style: { width: 1020, gap: 22, borderRadius: 18, borderWidth: 1, borderColor: "#e09f3e33", backgroundColor: "#1c1a17", padding: 44 }, children: [
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 30, color: "#f5f1ea", lineHeight: 42 }, children: t2("settings.debrid.phoneTitle") }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 22, color: "#a39c92", lineHeight: 32 }, children: t2("settings.debrid.phoneBody") }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "JetBrainsMono-Regular", fontSize: 54, letterSpacing: 6, color: colors.accent, lineHeight: 72 }, children: session.code }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "JetBrainsMono-Regular", fontSize: 26, color: "#f5f1ea", lineHeight: 36 }, children: session.page }),
        session.error ? /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 20, color: colors.warn, lineHeight: 28 }, children: session.error }) : null,
        /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", gap: 12 }, children: [
          session.expired ? /* @__PURE__ */ (0, jsx)(Button2, { label: t2("settings.debrid.phoneAgain"), onPress: session.again }) : null,
          /* @__PURE__ */ (0, jsx)(Button2, { variant: "outline", label: t2("settings.debrid.phoneCancel"), onPress: onClose })
        ] })
      ] })
    ] });
  }

  function DebridSection() {
    const t2 = useT();
    const services = useServices();
    const [entry, setEntry] = useState(null);
    const [phone, setPhone] = useState(null);
    const [status, setStatus] = useState(null);
    const [busy, setBusy] = useState(false);
    const [accounts, setAccounts] = useState({});
    const login = useRef(null);

    const check = async (service, key) => {
      let account = null;
      try {
        account = await accountOf({ http: Http, service, key });
      } catch (error) {
        // Networking may still be coming up when the page mounts: the row says why instead of
        // failing silently, and a later visit asks again.
        console.log(`[debrid] ${service}: the account could not be read: ${error.message}`);
        setAccounts((known) => ({ ...known, [service]: { ok: false, text: error.message } }));
        return;
      }
      let text;
      if (!account) text = t2("settings.debrid.unknown");
      else text = account.plan ? t2("settings.debrid.account", { name: account.name, plan: account.plan, until: account.until }) : t2("settings.debrid.accountNoPlan", { name: account.name });
      setAccounts((known) => ({ ...known, [service]: { ok: Boolean(account?.plan && !/free/i.test(account.plan)), text } }));
    };

    // Every saved key is checked once, so a cancelled or free account shows before a download
    // tries to convert through it.
    useEffect(() => {
      for (const service of SERVICES) {
        const key = services[service.key];
        if (key && !accounts[service.key]) void check(service.key, key);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const save = (service, value) => {
      try {
        setService(service, String(value).trim());
        setStatus({ kind: "ok", text: t2("settings.debrid.saved") });
        setBusy(true);
        void check(service, String(value).trim()).finally(() => setBusy(false));
      } catch (error) {
        setStatus({ kind: "error", text: error.message });
      }
    };
    const remove = (service) => {
      setService(service, "");
      setAccounts((known) => ({ ...known, [service]: null }));
      setStatus({ kind: "ok", text: t2("settings.debrid.removed") });
    };

    const startPhone = async (service) => {
      try {
        setBusy(true);
        const started = { ...(await createDeviceLogin({ http: Http, service }).start()), expired: false, error: "" };
        login.current?.cancel?.();
        const cancel = { cancelled: false, cancel() { this.cancelled = true; } };
        login.current = cancel;
        setPhone({ ...started, service, again: () => startPhone(service) });
        // The approval is watched here, not on a timer of the dialog: closing the dialog leaves the
        // wait running until it answers or the console backs out.
        const waiting = createDeviceLogin({ http: Http, service });
        for (;;) {
          if (cancel.cancelled) return;
          let result = null;
          try {
            result = await waiting.approved(started);
          } catch (error) {
            if (cancel.cancelled) return;
            setPhone((open) => open && { ...open, expired: error instanceof Expired, error: error.message });
            return;
          }
          if (cancel.cancelled) return;
          if (result) {
            setServices(result);
            setPhone(null);
            setStatus({ kind: "ok", text: t2("settings.debrid.linked") });
            void check(service, result[service]);
            return;
          }
        }
      } catch (error) {
        setStatus({ kind: "error", text: error.message });
      } finally {
        setBusy(false);
      }
    };

    return /* @__PURE__ */ (0, jsx)(ScrollView, { style: { flex: 1 }, children: /* @__PURE__ */ (0, jsxs)(View, { style: { gap: 4, paddingBottom: 24 }, children: [
      /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 20, color: colors.muted, lineHeight: 28 }, children: t2("settings.debrid.lead") }),
      status ? /* @__PURE__ */ (0, jsxs)(View, { style: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 }, children: [
        /* @__PURE__ */ (0, jsx)(Icon, { name: status.kind === "error" ? "alert" : "circleCheck", size: 20, color: status.kind === "error" ? colors.warn : colors.ok }),
        /* @__PURE__ */ (0, jsx)(Text, { style: { flex: 1, fontFamily: "Inter-Regular", fontSize: 18, color: "#a39c92", lineHeight: 26 }, children: status.text })
      ] }) : null,
      SERVICES.map((service) => /* @__PURE__ */ (0, jsx)(ServiceRow, {
        service,
        key: services[service.key],
        account: accounts[service.key],
        busy,
        onKey: () => setEntry(service.key),
        onPhone: () => startPhone(service.key),
        onRemove: () => remove(service.key)
      }, service.key)),
      /* @__PURE__ */ (0, jsx)(Text, { style: { fontFamily: "Inter-Regular", fontSize: 18, color: colors.subtle, lineHeight: 26 }, children: t2("settings.debrid.foot") }),
      entry ? /* @__PURE__ */ (0, jsx)(URLDialog, {
        title: t2(`settings.debrid.${entry}Title`),
        detail: t2(`settings.debrid.${entry}How`),
        initial: "",
        secret: true,
        confirm: t2("settings.debrid.enter"),
        submit: (value) => save(entry, value),
        onClose: () => setEntry(null)
      }) : null,
      phone ? /* @__PURE__ */ (0, jsx)(PhoneLogin, { session: phone, onClose: () => {
        login.current?.cancel?.();
        setPhone(null);
      } }) : null
    ] }) });
  }

export { DebridSection, ROW_H, RADIUS_CARD };
