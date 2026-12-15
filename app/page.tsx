"use client";
import { CountUp, ProgressBar } from "./MotionValue";

import Image from "next/image";
import dynamic from "next/dynamic";
import type { BusinessNote } from "./NotesWorkspace";
import { OrderKindPicker, SpecialOrderFields } from "./OrderKindFields";
import { readSpecialOrder } from "./special-order";
import { orderStages, specialOrderLabels, type SpecialOrderKind } from "./order-model";
import OrderPricingFields from "./OrderPricingFields";
import { acceptFirestoreWrite } from "./local-firestore-write";
import { FinanceIntentConflict, financeConnectionFailure, queueFinanceIntent, readFinanceIntents, receiptOrderState, updateFinanceIntent, type FinanceIntent } from "./offline-finance";
import { readShirtMix, poloPieces, shirtOrderPrice, suggestedShirtPrice, validateShirtOrderPrice } from "./order-pricing";
import ValuesPrivacyDialog from "./ValuesPrivacyDialog";
import VaultWorkspace from "./VaultWorkspace";
import type { BillInput } from "./FinanceWorkspace";
import { materialPurchaseBills } from "./notes/materials-model";
import { forecastMaterial } from "./material-forecast";
import { urgentOrder } from "./order-model";
import { orderAlerts, type OrderAlert } from "./order-alerts";
import { indexOrderPayments, nextOrderAction } from "./order-follow-up";
import { orderReceipt, type OrderReceiptInput } from "./order-receipt";
import { orderResult } from "./order-result";
import { monthlyClosing, type MonthlyClosingReport } from "./monthly-closing";
import CollectionAgenda from "./CollectionAgenda";
import { changedFields } from "./changed-fields";
import { prepareReloadEvent, type PrepareReload } from "./update-events";
import PaymentFeedback, { PaymentFeedbackSettings } from "./PaymentFeedback";
import BackupRecoveryGuard from "./BackupRecoveryGuard";
import { preparePaymentSound, paymentSucceeded, activitySucceeded } from "./payment-feedback";
import useConsoleKeys from "./useConsoleKeys";
import useInterfaceSounds from "./useInterfaceSounds";
import { operationCosts } from "./operations-data";
import type { PurchaseCostInput } from "./notes/PurchaseCostReview";
import { toDraft, type NoteMaterial } from "./notes-model";
import type { SewingChange } from "./SewingWorkspace";
import { readSewing, sewingBalances, validateSewingMovement, sewingBills, sewingNoteId, sewingOrderBalances, sewingPerson, sendSewingLot, mergeSewingShares } from "./sewing-model";
import { notePhotoOrderId, synchronizedOrderPhotos } from "./order-photo-sync";
import { synchronizedOrderQuantities } from "./order-quantity-sync";
import { dtfCanBeQueued, dtfSourceOrderId, indexDtfCustomerLinks, missingProductionDtf } from "./dtf-links";
import ProductionChecklistWindow from "./ProductionChecklistWindow";
import { changeDtfPrints, dtfForCustomer, readDtfPrints, type DtfInput, type DtfOrder, type DtfPrintChange, type DtfStage } from "./dtf-model";
import { dueLabel, dueTone, normalizeOrderStatus, orderDtfStatus, orderStatuses, type Order, type OrderDtfStatus, type OrderStatus } from "./order-model";
import { billIsSettled, billPaymentId, billReversal, billSettlementAfterEdit, currentBillExpense, customerAdjustments, customerBalances, customerNameKey, customerReceipt, customerRefund, financialSummary, nextMonthPayables, orderReceivables, roundMoney, type Bill, type Customer, type CustomerBalance } from "./finance-model";
import { makeId, millis, newDraft, readDocument, serializeDraft } from "./notes-model";
import { fabricHistoryEntry, historyDate, historyRows, legacyFabricPurchases, materialHistoryId, pendingFabric, validateHistoryInput, type HistoryEntry, type HistoryInput } from "./history-model";
import { confirmMaterialPurchase, updatePurchasedMaterials, type MaterialPurchaseInput } from "./notes/materials-model";
import { indexOrderTasks, taskCompletionMonth, type Task } from "./notes/task-model";
import FloatingTasks from "./notes/FloatingTasks";
import { changeRestockNote, newRestockNote, restockPrefix, restockTasks, restockBills, type RestockInput, type RestockChange } from "./notes/restock-model";
import useViewHistory from "./useViewHistory";
import MobileNavigation from "./MobileNavigation";
import NotesNavigation, { noteViews } from "./NotesNavigation";
import useInterfaceAppearance from "./useInterfaceAppearance";
import useInterfaceMotion from "./useInterfaceMotion";
import useControlFeedback from "./useControlFeedback";
import useThemedSelectMenus from "./useThemedSelectMenus";
import useThemedInputControls from "./useThemedInputControls";
import { TypedHeading, SiteTypewriter } from "./Typewriter";
import { Capacitor } from "@capacitor/core";
import { syncDailyReminders } from "./localNotifications";
import { pendingNotifications, type AppNotification } from "./pending-notifications";
import { hasWebPush, prepareWebPush, pushEnabledFor, enableWebPush, disableWebPush, sendWebPushTest, WebPushExpired, type WebPushSetup } from "./web-push-client";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  getAuth,
  initializeAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  clearIndexedDbPersistence,
  terminate,
  waitForPendingWrites,
  getDocs,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type SnapshotOptions,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  AlertTriangle,
  Bell,
  Boxes,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Eye,
  EyeOff,
  History,
  Home,
  KeyRound,
  LogOut,
  Moon,

  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  PictureInPicture2,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Settings,



  Sparkles,
  Spool,
  Sun,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

type CreateKind = "pedido" | "cliente" | "orcamento";
type UISize = "compact" | "comfortable" | "large" | "extra-large";
type DocumentPictureInPictureController = {
  window: Window | null;
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
};
type Transaction = {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense" | "transfer";
  account: "business" | "personal";
  category?: string;
  transactionDate?: string;
  source?: "bill" | "ai_adjustment" | "mercado_pago" | "pluggy" | "customer_receipt" | "customer_refund" | "order_payment";
  provider?: "mercado_pago" | "pluggy";
  providerTransactionId?: string;
  externalReference?: string;
  paymentMethod?: string;
  providerStatus?: string;
  feeAmount?: number;
  netAmount?: number | null;
  billId?: string;
  orderId?: string;
  customerId?: string;
  createdAt?: unknown;
};
type View = import("./useViewHistory").View;

const CustomersWorkspace = dynamic(() => import("./CustomersWorkspace"), { ssr: false });
const BackupSettings = dynamic(() => import("./BackupSettings"));
const FinanceWorkspace = dynamic(() => import("./FinanceWorkspace"), { ssr: false });
const ProductionBoard = dynamic(() => import("./ProductionBoard"), { ssr: false });
const SewingWorkspace = dynamic(() => import("./SewingWorkspace"), { ssr: false });
const MonthlyClosingWorkspace = dynamic(() => import("./MonthlyClosingWorkspace"), { ssr: false });
const AppearanceSettings = dynamic(() => import("./AppearanceSettings"), { ssr: false });
const InterfaceSoundSettings = dynamic(() => import("./InterfaceSoundSettings"), { ssr: false });
const ConsoleHome = dynamic(() => import("./ConsoleHome"));
const AtelierDashboard = dynamic(() => import("./AtelierDashboard"), { ssr: false });
const OrderPhotoField = dynamic(() => import("./OrderPhotoField"), { ssr: false });
const PhotoOptimization = dynamic(() => import("./PhotoOptimization"), { ssr: false });
const PSYZONAI = dynamic(() => import("./PSYZONAIWorkspace"), { ssr: false });
const NotesWorkspace = dynamic(() => import("./NotesWorkspace"), { ssr: false });
const DtfWorkspace = dynamic(() => import("./DtfWorkspace"), { ssr: false });
const HistoryWorkspace = dynamic(() => import("./HistoryWorkspace"), { ssr: false });
const RestockWorkspace = dynamic(() => import("./notes/RestockWorkspace"), { ssr: false });
const TasksWorkspace = dynamic(() => import("./notes/TasksWorkspace"), { ssr: false });

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const FIRESTORE_COLLECTIONS = ["orders", "customers", "transactions", "bills", "notes"] as const;
type UserCollection = (typeof FIRESTORE_COLLECTIONS)[number] | "dtfOrders" | "historyEntries" | "tasks" | "monthlyClosings" | "financeIntentReceipts";
const isFirebaseConfigured = [firebaseConfig.apiKey, firebaseConfig.authDomain, firebaseConfig.projectId, firebaseConfig.appId].every(Boolean);
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
let appCheckInitialized = false;
let authInstance: Auth | null = null;

const financialVisibilityKey = (uid: string) => `psy-financial-visibility:${uid}`;

function financialValuesHidden(uid?: string) {
  if (!uid) return true;
  try { return localStorage.getItem(financialVisibilityKey(uid)) !== "visible"; }
  catch { return true; }
}

function ensureAppCheck(app: FirebaseApp) {
  const siteKey = process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY;
  if (typeof window === "undefined" || !siteKey || appCheckInitialized) return;
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckInitialized = true;
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "appCheck/already-initialized") appCheckInitialized = true;
    else console.error("Firebase App Check initialization failed", { code: code || "UNKNOWN" });
  }
}

function clientAuth(app: FirebaseApp) {
  if (authInstance) return authInstance;

  try {
    authInstance = initializeAuth(app, {
      persistence: browserLocalPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code !== "auth/already-initialized") throw error;
    authInstance = getAuth(app);
  }

  return authInstance;
}

function userCollection(uid: string, name: UserCollection) {
  return collection(getFirestore(getApps()[0]), "users", uid, name);
}

function userDocument(uid: string, name: UserCollection, id: string) {
  return doc(getFirestore(getApps()[0]), "users", uid, name, id);
}

function isoOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

const statusProgress: Record<OrderStatus, number> = {
  Orçamento: 8,
  "Aguardando material": 35,
  Produção: 65,
  Pronto: 100,
  Entregue: 100,
};

const navItems: { id: View; label: string; icon: typeof Home }[] = [
  { id: "inicio", label: "Início", icon: Home },
  { id: "producao", label: "Produção", icon: Boxes },
  { id: "dtf", label: "DTF", icon: Printer },
  { id: "notas", label: "Bloco de notas", icon: NotebookPen },
  { id: "clientes", label: "Clientes", icon: UsersRound },
  { id: "financeiro", label: "Financeiro", icon: WalletCards },
  { id: "historico", label: "Histórico", icon: History },
  { id: "cofre", label: "Cofre de senhas", icon: KeyRound },
  { id: "mais", label: "Configuração", icon: Settings },
];
const navGroups = [
  { label: "Operação", items: navItems.filter((item) => ["inicio", "producao", "dtf", "notas", "clientes"].includes(item.id)) },
  { label: "Gestão", items: navItems.filter((item) => ["financeiro", "historico"].includes(item.id)) },
  { label: "Conta", items: navItems.filter((item) => item.id === "cofre" || item.id === "mais") },
];

export default function HomePage() {
  const [view, setView, noteId, dtfCustomerId] = useViewHistory();
  useEffect(() => { const timer = window.setInterval(() => setCalendarDate(localDateValue()), 30000); return () => window.clearInterval(timer); }, []);
  const [storedOrders, setOrders] = useState<Order[]>([]);
  const [dtfOrders, setDtfOrders] = useState<DtfOrder[]>([]);
  const [dtfConnection, setDtfConnection] = useState<"connecting" | "live" | "error">("connecting");
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [historyConnection, setHistoryConnection] = useState<"connecting" | "live" | "error">("connecting");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskConnection, setTaskConnection] = useState<"connecting" | "live" | "error">("connecting");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [notes, setNotes] = useState<BusinessNote[]>([]);
  const orders = useMemo(() => synchronizedOrderQuantities(storedOrders,notes,customers),[storedOrders,notes,customers]);
  const [firebaseState, setFirebaseState] = useState<"connecting" | "live" | "error" | "unconfigured">("connecting");
  const [online, setOnline] = useState(true);
  const [pendingLocalWrites, setPendingLocalWrites] = useState(false);
  const [pendingNoteIds, setPendingNoteIds] = useState<Set<string>>(() => new Set());
  const [financeQueue, setFinanceQueue] = useState<FinanceIntent[]>([]);
  const processingFinance = useRef(false);
  const [uid, setUid] = useState("");
  const interfaceSounds = useInterfaceSounds(uid);
  const interfaceAppearance = useInterfaceAppearance(uid);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataReady, setDataReady] = useState(false);

  const [authError, setAuthError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [dark, setDark] = useState(false);
  const [privateValues, setPrivateValues] = useState(true);
  const [privacyTarget, setPrivacyTarget] = useState<boolean | null>(null);
  const [calendarDate, setCalendarDate] = useState(() => localDateValue());
  const [uiSize, setUiSize] = useState<UISize>("comfortable");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [webPushSetup, setWebPushSetup] = useState<WebPushSetup | null>(null);
  const [webPushMessage, setWebPushMessage] = useState("");
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [savingOrder,setSavingOrder]=useState(false);
  const savingOrderRef=useRef(false);
  const [productionList, setProductionList] = useState<{ order: Order; noteId: string } | null>(null);
  useEffect(() => { setProductionList(null); }, [uid, view]);
  const [search, setSearch] = useState("");
  const getAiToken = useCallback(async () => {
    if (!user) throw new Error("Entre para acessar a Psyzon AI.");
    return user.getIdToken();
  }, [user]);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const aiPanelRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = aiPanelRef.current;
    if (aiPanelOpen && dialog && !dialog.open) dialog.showModal();
    if (!aiPanelOpen && dialog?.open) dialog.close();
  }, [aiPanelOpen]);
  const [modal, setModal] = useState<CreateKind | null>(null);
  const [toast, setToast] = useState("");
  const [floatingHost, setFloatingHost] = useState<Window | null>(null);
  const [standardSidebarCollapsed, setStandardSidebarCollapsed] = useState(false);
  const [studioSidebarCollapsed, setStudioSidebarCollapsed] = useState(true);
  const studio = interfaceAppearance.appearance.theme === "studio-glass";
  const consoleTheme = interfaceAppearance.appearance.theme === "ps5";
  useConsoleKeys(consoleTheme);
  const atelier = interfaceAppearance.appearance.theme === "atelier";
  const sidebarCollapsed = studio ? studioSidebarCollapsed : standardSidebarCollapsed;
  const setSidebarCollapsed = studio ? setStudioSidebarCollapsed : setStandardSidebarCollapsed;
  const searchRef = useRef<HTMLInputElement>(null);
  const floatingWindowRef = useRef<Window | null>(null);
  const floatingOpeningRef = useRef(false);
  const dailyRemindersSignature = useRef("");
  const contentRef = useInterfaceMotion(view, authReady && !!user && dataReady && interfaceAppearance.ready, interfaceAppearance.appearance.motion);
  useControlFeedback(interfaceAppearance.appearance.motion, floatingHost);
  useThemedSelectMenus();
  useThemedInputControls();

  useEffect(() => () => {
    floatingWindowRef.current?.close();
    floatingWindowRef.current = null;
  }, [uid]);

  useEffect(()=>{
    if(!uid)return;
    const prepare=(event:Event)=>(event as CustomEvent<PrepareReload>).detail.waitUntil(waitForPendingWrites(getFirestore(getApps()[0])).then(()=>!readFinanceIntents(uid).some(intent => !intent.error),()=>false));
    window.addEventListener(prepareReloadEvent,prepare);
    return()=>window.removeEventListener(prepareReloadEvent,prepare);
  },[uid]);

  useEffect(() => {
    const refresh = () => setFinanceQueue(readFinanceIntents(uid));
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [uid]);



  useEffect(() => {
    const storedTheme = localStorage.getItem("psy-theme");
    setDark(storedTheme === "dark");
    const storedSize = localStorage.getItem("psy-ui-size") as UISize | null;
    if (["compact", "comfortable", "large", "extra-large"].includes(storedSize ?? "")) setUiSize(storedSize!);
    if (Capacitor.isNativePlatform()) setNotificationsEnabled(localStorage.getItem("psy-notifications") !== "off");
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(async registration => {
        await registration.update().catch(() => {});
        (await navigator.serviceWorker.ready).active?.postMessage("PREPARE_OFFLINE");
      }).catch(() => {});

    if (!isFirebaseConfigured) {
      setFirebaseState("unconfigured");
      setAuthReady(true);
      setDataReady(true);
      return;
    }

    const app = getApps()[0] ?? initializeApp(firebaseConfig);
    ensureAppCheck(app);
    const auth = clientAuth(app);
    try { initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
    catch { /* Reuse the existing instance after a remount. */ }
    const db = getFirestore(app);
    const toList = <T extends { id: string }>(snapshot: { docs: Array<{ id: string; data: (options?: SnapshotOptions) => unknown }> }) =>
      snapshot.docs.map((item) => ({ id: item.id, ...(item.data({ serverTimestamps: "estimate" }) as Omit<T, "id">) } as T));
    let unsubscribers: Array<() => void> = [];
    const unsubscribeAuth = onAuthStateChanged(auth, (nextUser) => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      unsubscribers = [];
      setPrivateValues(financialValuesHidden(nextUser?.uid));
      setPrivacyTarget(null);
      setUser(nextUser);
      setUid(nextUser?.uid ?? "");
      setAuthReady(true);
      setAuthError("");
      setDataReady(false);
      setPendingLocalWrites(false);
      setPendingNoteIds(new Set());
      setDtfOrders([]);
      setDtfConnection("connecting");
      setHistoryEntries([]);
      setHistoryConnection("connecting");
      setTasks([]);
      setTaskConnection("connecting");

      if (!nextUser) {
        setOrders([]);
        setCustomers([]);
        setTransactions([]);
        setBills([]);
        setNotes([]);
        setFirebaseState("connecting");
        return;
      }

      const initialized = new Set<string>();
      const pendingWrites = new Set<string>();
      const trackLocalWrites = (name: string, pending: boolean) => {
        if (pending) pendingWrites.add(name);
        else pendingWrites.delete(name);
        setPendingLocalWrites(pendingWrites.size > 0);
      };
      const serverReady=new Set<string>();
      const cacheKey="psy-data-cache-ready-v1:"+nextUser.uid;
      let knownCounts:Record<string,number>={};try{const value=JSON.parse(localStorage.getItem(cacheKey)||"null");if(value&&typeof value==="object")knownCounts=value;}catch{}
      const serverCounts:Record<string,number>={};
      const markReady = (name: string, fromCache=false, count=0) => {
        if(!fromCache){serverReady.add(name);serverCounts[name]=count;}else serverReady.delete(name);
        if (!fromCache || (name === "notes" ? count >= knownCounts[name] : knownCounts[name] === count)) initialized.add(name);
        if (initialized.size === FIRESTORE_COLLECTIONS.length) {
          setDataReady(true);
        }
        if(serverReady.size===FIRESTORE_COLLECTIONS.length){setFirebaseState("live");try{localStorage.setItem(cacheKey,JSON.stringify(serverCounts));}catch{}}
        else setFirebaseState("connecting");
      };
      const handleError = (error: Error) => {
        console.error("Firestore connection failed", error);
        setFirebaseState("error");
        setDataReady(true);
      };

      setFirebaseState("connecting");
      unsubscribers = [
        onSnapshot(collection(db, "users", nextUser.uid, "orders"), {includeMetadataChanges:true}, (snapshot) => {
          setOrders(toList<Order>(snapshot)
            .map(order => ({ ...order, status: normalizeOrderStatus(order.status) }))
            .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))));
          markReady("orders",snapshot.metadata.fromCache,snapshot.docs.length);
        }, handleError),
        onSnapshot(collection(db, "users", nextUser.uid, "customers"), {includeMetadataChanges:true}, (snapshot) => {
          setCustomers(toList<Customer>(snapshot));
          markReady("customers",snapshot.metadata.fromCache,snapshot.docs.length);
        }, handleError),
        onSnapshot(collection(db, "users", nextUser.uid, "transactions"), {includeMetadataChanges:true}, (snapshot) => {
          setTransactions(toList<Transaction>(snapshot).sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))));
          markReady("transactions",snapshot.metadata.fromCache,snapshot.docs.length);
        }, handleError),
        onSnapshot(collection(db, "users", nextUser.uid, "bills"), {includeMetadataChanges:true}, (snapshot) => {
          setBills(toList<Bill>(snapshot).sort((a, b) => a.dueDay - b.dueDay));
          markReady("bills",snapshot.metadata.fromCache,snapshot.docs.length);
        }, handleError),
        onSnapshot(collection(db, "users", nextUser.uid, "notes"), {includeMetadataChanges:true}, (snapshot) => {
          setNotes(toList<BusinessNote>(snapshot));
          setPendingNoteIds(new Set(snapshot.docs.filter(note => note.metadata.hasPendingWrites).map(note => note.id)));
          trackLocalWrites("notes", snapshot.metadata.hasPendingWrites);
          markReady("notes",snapshot.metadata.fromCache,snapshot.docs.length);
        }, handleError),
        onSnapshot(collection(db, "users", nextUser.uid, "dtfOrders"), { includeMetadataChanges: true }, (snapshot) => {
          setDtfOrders(toList<DtfOrder>(snapshot));
          setDtfConnection(snapshot.metadata.fromCache ? "connecting" : "live");
        }, (error) => {
          console.error("DTF synchronization failed", error);
          setDtfConnection("error");
        }),
        onSnapshot(collection(db, "users", nextUser.uid, "historyEntries"), (snapshot) => {
          setHistoryEntries(toList<HistoryEntry>(snapshot));
          setHistoryConnection("live");
        }, (error) => {
          console.error("History synchronization failed", error);
          setHistoryConnection("error");
        }),
        onSnapshot(collection(db, "users", nextUser.uid, "tasks"), { includeMetadataChanges: true }, (snapshot) => {
          setTasks(toList<Task>(snapshot));
          trackLocalWrites("tasks", snapshot.metadata.hasPendingWrites);
          setTaskConnection("live");
        }, (error) => {
          console.error("Task synchronization failed", error);
          setTaskConnection("error");
        }),
      ];
    });

    return () => {
      unsubscribeAuth();
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, []);

  useEffect(() => {
    const connected = () => {
      setOnline(true);
      void navigator.serviceWorker?.getRegistration().then(registration => registration?.active?.postMessage("PREPARE_OFFLINE")).catch(() => {});
    };
    const disconnected = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", connected);
    window.addEventListener("offline", disconnected);
    return () => {
      window.removeEventListener("online", connected);
      window.removeEventListener("offline", disconnected);
    };
  }, []);

  useEffect(() => {
    if (!online || !navigator.serviceWorker) return;
    let timer: ReturnType<typeof setTimeout>;
    const prepareWorkspaces = () => {
      if (!navigator.serviceWorker.controller) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void Promise.allSettled([
          import("./FinanceWorkspace"), import("./ProductionBoard"), import("./NotesWorkspace"),
          import("./notes/TasksWorkspace"), import("./AtelierDashboard"),
        ]);
      }, 1200);
    };
    prepareWorkspaces();
    navigator.serviceWorker.addEventListener("controllerchange", prepareWorkspaces);
    return () => {
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener("controllerchange", prepareWorkspaces);
    };
  }, [online]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("psy-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    document.documentElement.dataset.uiSize = uiSize;
    localStorage.setItem("psy-ui-size", uiSize);
  }, [uiSize]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (view === "cofre" || document.querySelector('[aria-labelledby="create-title"][aria-busy="true"]')) return;
      if (target?.matches("input, textarea, select") || target?.isContentEditable) {
        if (event.key === "Escape") {
          setModal(null);
        }
        return;
      }
      if (event.key === "n") setModal("pedido");
      if (event.key === "c") setView("clientes");
      if (event.key === "f") setView("financeiro");
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setModal(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setView, view]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  const toggleFloatingMode = async () => {
    if (floatingOpeningRef.current) return;
    const controller = (window as Window & { documentPictureInPicture?: DocumentPictureInPictureController }).documentPictureInPicture;
    if (!controller) return showToast("Modo flutuante disponível no Edge ou Chrome atualizado");
    if (floatingWindowRef.current && !floatingWindowRef.current.closed) {
      floatingWindowRef.current.close();
      floatingWindowRef.current = null;
      setFloatingHost(null);
      return;
    }

    floatingOpeningRef.current = true;
    try {
      const floatingWindow = await controller.requestWindow({ width: 340, height: 430 });
      floatingWindowRef.current = floatingWindow;
      floatingWindow.document.title = "PSYZON GO · Afazeres";
      floatingWindow.addEventListener("pagehide", () => {
        if (floatingWindowRef.current !== floatingWindow) return;
        floatingWindowRef.current = null;
        setFloatingHost(null);
      });
      setFloatingHost(floatingWindow);
      showToast("Afazeres flutuantes ativados");
    } catch {
      showToast("Não foi possível abrir o modo flutuante");
    } finally {
      floatingOpeningRef.current = false;
    }
  };

  const signInGoogle = async () => {
    if (!isFirebaseConfigured) return;
    setAuthError("");
    try {
      const app = getApps()[0] ?? initializeApp(firebaseConfig);
      ensureAppCheck(app);
      const auth = clientAuth(app);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Google sign-in failed", error);
      const code = typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "";
      const messages: Record<string, string> = {
        "auth/unauthorized-domain": "Este endereço ainda não foi autorizado no Firebase. Adicione o domínio em Authentication > Settings > Authorized domains.",
        "auth/operation-not-allowed": "O login com Google ainda não está habilitado no Firebase Authentication.",
        "auth/popup-blocked": "O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.",
        "auth/popup-closed-by-user": "A janela de login foi fechada antes da conclusão. Tente novamente.",
        "auth/network-request-failed": "Não foi possível acessar o Google agora. Verifique sua conexão e tente novamente.",
      };
      setAuthError(messages[code] ?? "Não foi possível entrar. Verifique a configuração do Google no Firebase e tente novamente.");
    }
  };

  const closePrivacy = () => setPrivacyTarget(null);
  const requestPrivacy = (hide: boolean) => setPrivacyTarget(hide);
  const confirmPrivacy = () => {
    if (privacyTarget === null || !uid || clientAuth(getApps()[0]).currentUser?.uid !== uid) return;
    try { localStorage.setItem(financialVisibilityKey(uid), privacyTarget ? "hidden" : "visible"); }
    catch { /* Keep the manual choice for this tab when storage is unavailable. */ }
    setPrivateValues(privacyTarget);
    closePrivacy();
  };

  useEffect(() => {
    if (!uid || Capacitor.isNativePlatform()) return;
    setWebPushSetup(null);
    setNotificationsEnabled(false);
    if (!hasWebPush()) {
      setWebPushMessage("No iPhone, abra o Psyzon GO pelo ícone da Tela de Início. No PC, use um navegador compatível.");
      return;
    }

    let cancelled = false;
    setWebPushMessage("Preparando as notificações deste dispositivo…");
    void prepareWebPush().then(async (setup) => {
      const subscription = await setup.registration.pushManager.getSubscription();
      if (cancelled) return;
      setWebPushSetup(setup);
      setNotificationsEnabled(Notification.permission === "granted" && Boolean(subscription) && pushEnabledFor(uid));
      setWebPushMessage(Notification.permission === "denied" ? "Permita as notificações nos ajustes deste dispositivo." : "");
    }).catch(() => {
      if (!cancelled) setWebPushMessage("Avisos em segundo plano indisponíveis. Reabra o Psyzon GO para tentar novamente.");
    });
    return () => { cancelled = true; };
  }, [uid]);

  const signOutGoogle = async () => {
    closePrivacy();
    if (!isFirebaseConfigured) return;
    if (notificationBusy) return showToast("Aguarde a configuração dos avisos antes de sair.");
    const saves:Promise<boolean>[]=[];window.dispatchEvent(new CustomEvent<PrepareReload>(prepareReloadEvent,{detail:{waitUntil:promise=>saves.push(promise)}}));
    if(!(await Promise.all(saves)).every(Boolean)){showToast("Salve as alterações pendentes antes de sair.");return;}
    if (user && !Capacitor.isNativePlatform() && hasWebPush() && pushEnabledFor(user.uid)) {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) await disableWebPush(user, registration);
      } catch {
        showToast("Desative os avisos deste dispositivo antes de sair.");
        return;
      }
    }
    await signOut(clientAuth(getApps()[0]));
    setView("inicio");
    try{localStorage.removeItem("psy-data-cache-ready-v1:"+uid);const db=getFirestore(getApps()[0]);await terminate(db);await clearIndexedDbPersistence(db);}catch{/* Other open tabs can hold the cache until they close. */}
    window.location.reload();
  };

  const resetAllData = async () => {
    if (!uid) return;
    if (dtfConnection !== "live") return showToast("Aguarde a sincronização dos pedidos DTF para resetar os dados.");
    if (historyConnection !== "live") return showToast("Aguarde a sincronização do histórico para resetar os dados.");
    if (taskConnection !== "live") return showToast("Aguarde a sincronização dos afazeres para resetar os dados.");
    if (!window.confirm("Apagar definitivamente todos os pedidos, incluindo DTF, clientes, contas, movimentações, anotações, afazeres e histórico desta conta?")) return;
    setResetting(true);
    try {
      const closings = await getDocs(userCollection(uid, "monthlyClosings"));
      const records = [
        ...closings.docs.map(item => ["monthlyClosings", item.id] as const),
        ...orders.map((item) => ["orders", item.id] as const),
        ...dtfOrders.map((item) => ["dtfOrders", item.id] as const),
        ...customers.map((item) => ["customers", item.id] as const),
        ...transactions.map((item) => ["transactions", item.id] as const),
        ...bills.map((item) => ["bills", item.id] as const),
        ...notes.map((item) => ["notes", item.id] as const),
        ...historyEntries.map((item) => ["historyEntries", item.id] as const),
        ...tasks.map((item) => ["tasks", item.id] as const),
      ];
      for (let start = 0; start < records.length; start += 450) {
        const batch = writeBatch(getFirestore(getApps()[0]));
        records.slice(start, start + 450).forEach(([name, id]) => batch.delete(userDocument(uid, name, id)));
        await batch.commit();
      }
      setOrders([]);
      setDtfOrders([]);
      setCustomers([]);
      setTransactions([]);
      setBills([]);
      setNotes([]);
      setHistoryEntries([]);
      setTasks([]);
      showToast("Todos os dados foram removidos");
    } catch (error) {
      console.error("Reset failed", error);
      showToast("Não foi possível resetar os dados");
    } finally {
      setResetting(false);
    }
  };

  const saveSewing = async (change: SewingChange) => {
    if (firebaseState !== "live") throw new Error("Aguarde a sincronização.");
    if (change.type === "pay-order" || (change.type === "entry" && change.entry.kind === "payment")) preparePaymentSound(uid);
    let paymentInfo: { description: string; amount: number } | undefined;
    await runTransaction(getFirestore(getApps()[0]), async (transaction) => {
      paymentInfo = undefined;
      const ref = userDocument(uid, "notes", sewingNoteId);
      const snapshot = await transaction.get(ref);
      const ledger = readSewing(
        snapshot.exists()
          ? [{ id: sewingNoteId, content: String(snapshot.data().content) }]
          : [],
      );
      let operation = change;
      if (change.type === "pay-order" || change.type === "movement" || change.type === "send-lot" || (change.type === "entry" && change.entry.kind === "offset")) {
        const operationId = change.type === "entry" ? change.entry.id : change.type === "movement" || change.type === "send-lot" ? change.movement.id : change.id;
        if (ledger.entries.some(entry => entry.id === operationId) || ledger.movements?.some(item => item.id === operationId)) return;
        // Read the source documents in the same transaction as the settlement.
        const [orderSnapshots, noteSnapshots] = await Promise.all([
          Promise.all(
            storedOrders.map((order) =>
              transaction.get(userDocument(uid, "orders", order.id)),
            ),
          ),
          Promise.all(
            notes
              .filter((note) => note.id !== sewingNoteId)
              .map((note) =>
                transaction.get(userDocument(uid, "notes", note.id)),
              ),
          ),
        ]);
        const latestOrders = orderSnapshots
          .filter((snapshot) => snapshot.exists())
          .map(
            (snapshot) => ({ ...snapshot.data(), id: snapshot.id }) as Order,
          );
        const latestNotes = noteSnapshots
          .filter((snapshot) => snapshot.exists())
          .map(
            (snapshot) =>
              ({ ...snapshot.data(), id: snapshot.id }) as BusinessNote,
          );
        const effective = synchronizedOrderQuantities(
          latestOrders,
          latestNotes,
          customers,
        );
        if (change.type === "send-lot") {
          Object.assign(ledger, sendSewingLot(ledger, effective, change, calendarDate));
        } else if (change.type === "movement") {
          const movement = change.movement;
          validateSewingMovement(ledger, effective, movement, calendarDate);
          ledger.movements = [...(ledger.movements ?? []), movement];
        } else if (change.type === "entry") {
          const balance = sewingBalances(effective, ledger).find(item => item.person === change.entry.person);
          if (!balance || change.entry.amount > balance.printCredit || change.entry.amount > balance.balance) throw new Error("O crédito ou a dívida mudou. Confira o valor disponível.");
        } else {
          const person = change.person;
          if (!ledger.people.includes(person)) throw new Error("Costureira indisponível.");
          const row = sewingOrderBalances(effective, ledger, person).find(
            (row) => row.order.id === change.orderId,
          );
          if (!row || row.remaining <= 0 || row.remaining !== change.expected)
            throw new Error(
              "O saldo deste pedido mudou. Confira o valor atualizado antes de pagar.",
            );
          operation = {
            type: "entry",
            entry: {
              id: change.id,
              kind: "payment",
              person,
              quantity: 0,
              amount: row.remaining,
              date: change.date,
              orderId: change.orderId,
              name: "Costura · " + row.order.customer.slice(0, 140),
            },
          };
        }
      }
      if (
        operation.type === "person-rename" ||
        operation.type === "person-remove"
      ) {
        const { from, name } = operation;
        if (
          !ledger.people.includes(from) ||
          !name ||
          name.length > 80 ||
          name === from
        )
          throw new Error("Informe uma costureira válida.");
        if (operation.type === "person-rename" && ledger.people.includes(name))
          throw new Error("Já existe uma costureira com este nome.");
        if (operation.type === "person-remove" && !ledger.people.includes(name))
          throw new Error("Escolha a costureira que receberá os pedidos.");
        ledger.people =
          operation.type === "person-rename"
            ? ledger.people.map((person) => (person === from ? name : person))
            : ledger.people.filter((person) => person !== from);
        if ((ledger.defaultPerson || "Zefa") === from)
          ledger.defaultPerson = name;
        for (const [id, person] of Object.entries(ledger.assignments))
          if (person === from) ledger.assignments[id] = name;
        for (const [id, shares] of Object.entries(ledger.allocations ?? {}))
          ledger.allocations![id] = mergeSewingShares(shares, from, name);
        for (const movement of ledger.movements ?? []) if (movement.person === from) movement.person = name;
        for (const entry of ledger.entries)
          if (entry.person === from) {
            entry.person = name;
            if (entry.kind === "payment")
              transaction.update(
                userDocument(uid, "transactions", "sewing-payment-" + entry.id),
                { description: "Costura · " + name },
              );
          }
      } else if (operation.type === "person") {
        if (
          !operation.name ||
          operation.name.length > 80 ||
          ledger.people.includes(operation.name)
        )
          throw new Error("Informe um nome novo válido.");
        ledger.people.push(operation.name);
      } else if (operation.type === "hide-order") {
        const { orderId } = operation;
        if (ledger.hiddenOrderIds?.includes(orderId)) return;
        if (!ledger.excludedOrderIds?.includes(orderId) || ledger.entries.some(entry => entry.orderId === orderId && entry.kind === "payment"))
          throw new Error("Só é possível remover da lista pedidos sem cobrança e sem pagamento vinculado.");
        ledger.hiddenOrderIds = [...(ledger.hiddenOrderIds ?? []), orderId];
      } else if (operation.type === "exclude-order") {
        const { orderId, excluded } = operation;
        if (ledger.hiddenOrderIds?.includes(orderId)) throw new Error("Este pedido foi removido da lista de costura.");
        const order = await transaction.get(userDocument(uid, "orders", orderId));
        if (!order.exists()) throw new Error("Pedido indisponível.");
        if (excluded && ledger.entries.some(entry => entry.orderId === orderId && entry.kind === "payment"))
          throw new Error("Desfaça o pagamento vinculado antes de excluir a cobrança.");
        const ids = new Set(ledger.excludedOrderIds);
        if (excluded) ids.add(orderId);
        else ids.delete(orderId);
        ledger.excludedOrderIds = [...ids];
      } else if (operation.type === "assign") {
        if (ledger.hiddenOrderIds?.includes(operation.orderId)) throw new Error("Este pedido foi removido da lista de costura.");
        if (
          !ledger.people.includes(operation.person) ||
          (operation.rate !== null && ![4, 7].includes(operation.rate))
        )
          throw new Error("Costureira ou tarifa inválida.");
        if (sewingPerson(ledger, operation.orderId) !== operation.person && (
          ledger.allocations?.[operation.orderId]?.length ||
          ledger.movements?.some(item => item.orderId === operation.orderId) ||
          ledger.entries.some(item => item.orderId === operation.orderId && item.kind !== "print")
        )) throw new Error("Este pedido já tem lotes ou acertos. Use Enviar lote para distribuir as peças disponíveis.");
        ledger.assignments[operation.orderId] = operation.person;
        if (operation.rate === null) delete ledger.rates[operation.orderId];
        else ledger.rates[operation.orderId] = operation.rate;
      } else if (operation.type === "entry") {
        const entry = operation.entry;
        if (
          !ledger.people.includes(entry.person) ||
          !Number.isFinite(entry.amount) ||
          entry.amount <= 0 ||
          entry.amount > 100000000 ||
          (entry.name !== undefined && entry.name.length > 160) ||
          !["print", "payment", "offset"].includes(entry.kind) ||
          !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(entry.date)
        )
          throw new Error("Lançamento inválido.");
        if (
          entry.kind === "print" &&
          (!Number.isInteger(entry.quantity) ||
            entry.quantity < 1 ||
            ![entry.quantity * 2, entry.quantity * 4].includes(entry.amount))
        )
          throw new Error("Quantidade inválida.");
        if (entry.date > calendarDate) throw new Error("A data não pode estar no futuro.");
        if (ledger.entries.some((item) => item.id === entry.id)) return;
        ledger.entries.push(entry);
        if (entry.kind === "payment") {
          paymentInfo = { description: "Costura · " + entry.person, amount: entry.amount };
          transaction.set(
            userDocument(uid, "transactions", "sewing-payment-" + entry.id),
            {
              description: "Costura · " + entry.person,
              amount: entry.amount,
              type: "expense",
              account: "business",
              category: "Costura",
              transactionDate: entry.date,
              createdAt: serverTimestamp(),
            },
          );
        }
      } else if (operation.type === "rename") {
        const entry = ledger.entries.find((entry) => entry.id === operation.id);
        if (
          !entry ||
          entry.kind !== "print" ||
          !operation.name.trim() ||
          operation.name.length > 160
        )
          throw new Error("Informe um nome válido para a estampagem.");
        entry.name = operation.name.trim();
      } else if (operation.type === "remove") {
        const candidate = ledger.entries.find(item => item.id === operation.id);
        if (candidate?.kind === "print") {
          const balance = sewingBalances(orders, ledger).find(item => item.person === candidate.person);
          if ((balance?.printCredit ?? 0) < candidate.amount) throw new Error("Desfaça o acerto que utilizou este crédito antes de remover a estampagem.");
        }
        const entry = ledger.entries.find((item) => item.id === operation.id);
        if (entry?.kind === "payment")
          transaction.delete(
            userDocument(uid, "transactions", "sewing-payment-" + entry.id),
          );
        ledger.entries = ledger.entries.filter(
          (item) => item.id !== operation.id,
        );
      }
      transaction.set(ref, {
        title: "Costureiras",
        content: JSON.stringify(ledger),
        category: "Geral",
        pinned: false,
        materials: [],
        updatedAt: serverTimestamp(),
      });
    });
    if (paymentInfo) paymentSucceeded({ uid, title: "Pagamento de costura registrado", ...paymentInfo });
  };

  const balances = useMemo(() => customerBalances(customers, orders), [customers, orders]);
  const queuedDtf = useMemo(() => missingProductionDtf(orders, customers, notes, dtfOrders), [orders, customers, notes, dtfOrders]);
  useEffect(() => {
    if (!uid || !dataReady || firebaseState !== "live" || dtfConnection !== "live" || !queuedDtf.length) return;
    const db = getFirestore(getApps()[0]);
    for (const { id, ...input } of queuedDtf) {
      const sourceRef = userDocument(uid, "orders", dtfSourceOrderId(id));
      const dtfRef = userDocument(uid, "dtfOrders", id);
      void runTransaction(db, async transaction => {
        const [source, existing] = await Promise.all([transaction.get(sourceRef), transaction.get(dtfRef)]);
        if (!source.exists() || existing.exists() || !dtfCanBeQueued({ ...source.data(), id: source.id } as Order)) return;
        transaction.set(dtfRef, { ...input, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }).catch(() => console.warn("Não foi possível sincronizar um pedido da Produção com DTF."));
    }
  }, [uid, dataReady, firebaseState, dtfConnection, queuedDtf]);
  const dtfLinks = useMemo(() => dtfOrders.map(order => [order, ...readDtfPrints(order.printsData)]), [dtfOrders]);
  const stockItems = useMemo(() => restockTasks(notes), [notes]);
  const stockPayables = useMemo(() => restockBills(stockItems), [stockItems]);
  const materialPayables = useMemo(() => materialPurchaseBills(notes, orders, customers), [notes, orders, customers]);
  const sewingLedger = useMemo(() => readSewing(notes), [notes]);
  const operations = useMemo(() => ["producao", "historico"].includes(view) ? operationCosts(orders, notes, customers, transactions) : undefined, [view, orders, notes, customers, transactions]);
  const orderCosts = operations?.costs ?? new Map();
  const sewingCosts = operations?.sewing ?? new Map<string, number>();
  const alerts = useMemo(() => (["producao", "inicio"].includes(view)) ? orderAlerts(orders, notes, customers, dtfOrders, sewingLedger, money.format) : new Map(), [view, orders, notes, customers, dtfOrders, sewingLedger]);
  const orderPayments = useMemo(() => indexOrderPayments(transactions), [transactions]);
  const orderTasks = useMemo(() => indexOrderTasks(orders, customers, tasks), [orders, customers, tasks]);
  const sewingPayables = sewingBills(orders, sewingLedger);
  const sewingTotal = sewingPayables.reduce((sum,bill)=>sum+bill.amount,0);
  const allPayables = [...bills, ...stockPayables, ...sewingPayables, ...materialPayables];
  const visibleCustomers = balances.filter((customer) => !customer.archived);
  const { pending, toPay: payable, debtors } = financialSummary(balances, allPayables, calendarDate.slice(0, 7));
  const nextPayables = view === "inicio" ? nextMonthPayables(allPayables, calendarDate.slice(0, 7)) : undefined;
  const orderBalances = orderReceivables(balances, orders);
  const productionOrders = orders.map(order => ({ ...order, receivable: orderBalances.get(order.id) ?? 0 }));
  const activeOrders = productionOrders.filter(order => order.status !== "Entregue" && order.orderKind !== "collection");
  const confirmedOrders = activeOrders.filter(order => order.status !== "Orçamento");
  const overdue = confirmedOrders.filter((order) => dueTone(order.dueDate, order.status) === "danger");
  const urgent = confirmedOrders.filter((order) => ["danger", "warning"].includes(dueTone(order.dueDate, order.status)));

  const notifications = useMemo(
    () => pendingNotifications(orders, bills, stockItems, calendarDate),
    [orders, bills, stockItems, calendarDate],
  );
  const previousNotificationSounds = useRef<{ uid: string; ids: Set<string> } | null>(null);
  useEffect(() => {
    if (!uid || !dataReady || firebaseState !== "live") return;
    const ids = new Set(notifications.map(item => item.id));
    const previous = previousNotificationSounds.current;
    previousNotificationSounds.current = { uid, ids };
    if (previous?.uid === uid && [...ids].some(id => !previous.ids.has(id))) interfaceSounds.notify();
  }, [uid, dataReady, firebaseState, notifications, interfaceSounds.notify]);
  const dtfAlertCount = notifications.filter(item => item.id.startsWith("dtf-")).length;

  const openNotification = (item: AppNotification) => {
    setView(item.view);
    setNotificationsOpen(false);
    if (item.orderId) setEditingOrder(orders.find(order => order.id === item.orderId) ?? null);
  };

  useEffect(() => {
    const openFromSystemNotification = () => {
      const [destination, query] = location.hash.split("?");
      if (destination !== "#inicio" || new URLSearchParams(query).get("notificacoes") !== "1") return;
      history.replaceState(history.state, "", destination);
      window.scrollTo({ top: 0 });
      setNotificationsOpen(true);
    };
    openFromSystemNotification();
    window.addEventListener("hashchange", openFromSystemNotification);
    return () => window.removeEventListener("hashchange", openFromSystemNotification);
  }, []);

  useEffect(() => {
    if (!dataReady || !notificationsEnabled || !Capacitor.isNativePlatform()) return;
    const signature = JSON.stringify(notifications.map(({ title, detail, tone, view }) => ({ title, detail, tone, view })));
    if (dailyRemindersSignature.current === signature) return;
    dailyRemindersSignature.current = signature;
    syncDailyReminders(true, true, notifications).then((status) => {
      if (status !== "denied" && status !== "unsupported") return;
      setNotificationsEnabled(false);
      localStorage.setItem("psy-notifications", "off");
      showToast(status === "unsupported" ? "Atualize o aplicativo para ativar os lembretes" : "Permissão de notificações não concedida");
    }).catch((error) => {
      dailyRemindersSignature.current = "";
      console.error("Não foi possível agendar os lembretes", error);
    });
  }, [dataReady, notifications, notificationsEnabled]);

  const changeNotifications = async (enabled: boolean) => {
    if (Capacitor.isNativePlatform()) {
      try {
        const status = await syncDailyReminders(enabled, enabled, notifications);
        const accepted = status !== "denied" && status !== "unsupported";
        setNotificationsEnabled(enabled && accepted);
        localStorage.setItem("psy-notifications", enabled && accepted ? "on" : "off");
        showToast(enabled && accepted ? "Lembretes ativados para 08:00, 14:00 e 19:00" : status === "unsupported" ? "Atualize o aplicativo para ativar os lembretes" : enabled ? "Permissão de notificações não concedida" : "Lembretes desativados");
      } catch (error) {
        console.error("Não foi possível alterar os lembretes", error);
        showToast("Não foi possível configurar as notificações");
      }
      return;
    }

    if (!user || !webPushSetup || notificationBusy) return;
    setNotificationBusy(true);
    try {
      if (enabled) await enableWebPush(user, webPushSetup);
      else await disableWebPush(user, webPushSetup.registration);
      setNotificationsEnabled(enabled);
      setWebPushMessage("");
      showToast(enabled ? "Avisos ativados neste dispositivo" : "Avisos desativados neste dispositivo");
    } catch (error) {
      const message = Notification.permission === "denied"
        ? "Permita as notificações nos ajustes deste dispositivo."
        : error instanceof Error ? error.message : "Não foi possível configurar as notificações.";
      setWebPushMessage(message);
    } finally {
      setNotificationBusy(false);
    }
  };

  const testNotifications = async () => {
    if (!user || !webPushSetup || notificationBusy) return;
    setNotificationBusy(true);
    try {
      await sendWebPushTest(user, webPushSetup.registration);
      showToast("Notificação de teste enviada para este dispositivo");
    } catch (error) {
      if (error instanceof WebPushExpired) {
        await disableWebPush(user, webPushSetup.registration).catch(() => {});
        setNotificationsEnabled(false);
      }
      setWebPushMessage(error instanceof Error ? error.message : "Não foi possível enviar o teste.");
    } finally {
      setNotificationBusy(false);
    }
  };

  const searchResults = useMemo(() => {
    const value = search.trim().toLocaleLowerCase("pt-BR");
    if (!value) return [];
    return orders.filter((order) => [order.customer, order.product, order.id, order.phone, String(order.total)].some((field) => field?.toLocaleLowerCase("pt-BR").includes(value))).slice(0, 5);
  }, [orders, search]);

  const displayMoney = (value: number) => money.format(value);
  const displayTotal = (value: number) => privateValues ? "R$ ••••••" : displayMoney(value);
  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const kind = modal;
    if (!kind) return;

    try {
      if (kind === "pedido" || kind === "orcamento") {
        const requestedKind = form.get("orderKind");
        const special = kind === "pedido" && (requestedKind === "repair" || requestedKind === "collection") ? requestedKind : undefined;
        if (firebaseState !== "live") throw new Error("Firestore ainda não está conectado");
        const db = getFirestore(getApps()[0]);
        const customer = String(form.get("customer") ?? "").trim();
        if (!customer || customer.length > 120) throw new Error("Confira o nome do cliente.");
        const existingCustomer = customers.find(item => customerNameKey(item.name) === customerNameKey(customer));
        const common = {
          customer,
          phone: String(form.get("phone") || (special ? existingCustomer?.phone : "") || ""),
          paid: Number(form.get("paid")),
          notes: String(form.get("notes") || ""),
          photoData: String(form.get("photoData") || ""),
          createdAt: serverTimestamp(),
        };
        let nextOrder: Omit<Order, "id">;
        if (special) {
          nextOrder = { ...common, ...readSpecialOrder(form, special), status: special === "repair" ? "Produção" : "Pronto" };
        } else {
          const quantity = Number(form.get("quantity"));
          const pricingMode = form.get("pricingMode") === "quantity" ? "quantity" : "manual";
          const unitPrice = pricingMode === "quantity" ? suggestedShirtPrice(quantity) : Number(form.get("unitPrice"));
          const childQuantity = Number(form.get("childQuantity"));
          const childUnitPrice = String(form.get("childUnitPrice") ?? "") === "" ? null : Number(form.get("childUnitPrice"));
          const shirtPricing = { ...readShirtMix(form), unitPrice, quantity, childQuantity, childUnitPrice, totalAdjustment: Number(form.get("totalAdjustment") || 0) };
          validateShirtOrderPrice(shirtPricing);
          nextOrder = {
            ...common, ...shirtPricing, pricingMode,
            product: String(form.get("product")), dueDate: String(form.get("dueDate")),
            total: shirtOrderPrice(shirtPricing).total,
            status: kind === "orcamento" ? "Orçamento" : "Aguardando material",
            dtfStatus: String(form.get("dtfStatus")) as OrderDtfStatus,
          };
        }
        if (
          !Number.isFinite(nextOrder.paid) ||
          nextOrder.paid < 0 ||
          nextOrder.paid > nextOrder.total
        )
          throw new Error("O recebido excede o total do pedido.");
        const orderReference = doc(userCollection(uid, "orders"));
        const orderKey = orderReference.id;
        const customerKey =
          nextOrder.customer
            .toLocaleLowerCase("pt-BR")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || orderKey;
        const batch = writeBatch(db);
        batch.set(orderReference, nextOrder);
        batch.set(
          userDocument(uid, "customers", existingCustomer?.id ?? customerKey),
          {
            name: nextOrder.customer.trim(),
            phone: nextOrder.phone ?? "",
            archived: false,
            ...(existingCustomer?.archived
              ? customerAdjustments(
                  0,
                  0,
                  orders.filter(
                    (order) =>
                      customerNameKey(order.customer) ===
                      customerNameKey(nextOrder.customer),
                  ),
                )
              : {}),
          },
          { merge: true },
        );
        if (nextOrder.paid > 0) {
          batch.set(doc(userCollection(uid, "transactions")), {
            description: `Entrada · ${nextOrder.customer}`,
            amount: nextOrder.paid,
            type: "income",
            account: "business",
            category: "Vendas",
            orderId: orderKey,
            transactionDate: localDateValue(),
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        showToast(kind === "orcamento" ? "Orçamento criado" : "Pedido criado e financeiro atualizado");
      } else if (kind === "cliente") {
        const name = String(form.get("name")).trim();
        const existing = customers.find(
          (customer) =>
            customerNameKey(customer.name) === customerNameKey(name),
        );
        const customer = {
          name,
          phone: String(form.get("phone") || ""),
          company: String(form.get("company") || ""),
          archived: false,
        };
        if (firebaseState !== "live")
          throw new Error("Firestore ainda não está conectado");
        if (existing)
          await setDoc(
            userDocument(uid, "customers", existing.id),
            {
              ...customer,
              ...(existing.archived
                ? customerAdjustments(
                    0,
                    0,
                    orders.filter(
                      (order) =>
                        customerNameKey(order.customer) ===
                        customerNameKey(name),
                    ),
                  )
                : {}),
            },
            { merge: true },
          );
        else await addDoc(userCollection(uid, "customers"), customer);
        showToast("Cliente adicionado");
      }
      setModal(null);
    } catch (error) {
      console.error(error);
      showToast(
        error instanceof Error && !error.name.startsWith("Firebase")
          ? error.message
          : "Não foi possível concluir agora",
      );
    }
  };

  const updateStatus = async (order: Order, status: OrderStatus) => {
    if (firebaseState !== "live") throw new Error("Aguarde a conexão para atualizar a etapa.");
    if (!orderStages(order).some(stage => stage === status)) throw new Error("Esta etapa não se aplica a este pedido.");
    const forward=orderStatuses.indexOf(status)>orderStatuses.indexOf(order.status);
    if(forward)preparePaymentSound(uid);
    try {
      await updateDoc(userDocument(uid, "orders", order.id), { status, deliveredAt: status === "Entregue" ? order.deliveredAt || calendarDate : null });
      if(forward)activitySucceeded({uid,title:status==="Entregue"?"Pedido entregue!":status==="Pronto"?"Pedido pronto!":"Etapa concluída",description:order.customer+" · "+status,kind:status==="Pronto"||status==="Entregue"?"milestone":"tick",progress:status==="Entregue"?100:statusProgress[status],previousProgress:statusProgress[order.status]});
      else showToast("Etapa do pedido atualizada");
    } catch {
      throw new Error("Não foi possível salvar a etapa. Tente novamente.");
    }
  };

  const deleteOrder = async (order: Order) => {
    if (firebaseState !== "live") throw new Error("Aguarde a conexão para excluir o pedido.");
    const confirmed = window.confirm(`Excluir o pedido “${order.product}” de ${order.customer}? O pedido sai da Produção e dos totais. Os recebimentos registrados e as anotações ficam no histórico.`);
    if (!confirmed) return;
    try {
      await deleteDoc(userDocument(uid, "orders", order.id));
      showToast("Pedido excluído");
    } catch {
      throw new Error("Não foi possível excluir o pedido. Tente novamente.");
    }
  };

  const saveDtf = async (input: DtfInput, previous?: DtfOrder) => {
    if (!uid || dtfConnection !== "live") throw new Error("Aguarde a sincronização dos pedidos DTF.");
    const original = previous && { ...previous, quantity: previous.quantity ?? 0, referencePhotos: previous.referencePhotos ?? "" };
    const changes = original ? Object.fromEntries(Object.entries(input).filter(([field, value]) => original[field as keyof DtfInput] !== value)) : input;
    const data = { ...changes, updatedAt: serverTimestamp() };
    const reference=previous?userDocument(uid,"dtfOrders",previous.id):doc(userCollection(uid,"dtfOrders"));
    try {
      await runTransaction(getFirestore(getApps()[0]),async batch=>{
      if(previous){const current=await batch.get(reference);if(!current.exists()||current.data().paidCents!==previous.paidCents)throw new Error("O pagamento DTF mudou. Reabra o pedido.");}
      if (previous) batch.update(reference, data);
      else batch.set(reference, { ...data, createdAt: serverTimestamp() });
      const sourceId = previous && dtfSourceOrderId(previous.id);
      const linkedId = sourceId ? orders.find(order => order.id === sourceId)?.id : indexDtfCustomerLinks(visibleCustomers, orders, notes).get(input.customerId)?.orderId;
      if (linkedId && (previous ? input.photoData !== previous.photoData : !!input.photoData)) batch.update(userDocument(uid, "orders", linkedId), { photoData: input.photoData });
      });
      showToast(previous ? "Pedido DTF atualizado" : "Pedido DTF cadastrado");
    } catch { throw new Error("Não foi possível salvar o pedido DTF. Confira a conexão e tente novamente."); }
  };

  const moveDtf = async (id: string, stage: DtfStage) => {
    if (!uid || dtfConnection !== "live") throw new Error("Aguarde a sincronização dos pedidos DTF.");
    try { await updateDoc(userDocument(uid, "dtfOrders", id), { stage, updatedAt: serverTimestamp() }); }
    catch { throw new Error("Não foi possível alterar a etapa do pedido DTF."); }
    showToast(`Pedido DTF · ${stage}`);
  };

  const deleteDtf = async (id: string) => {
    if (!uid || dtfConnection !== "live") throw new Error("Aguarde a sincronização dos pedidos DTF.");
    try {
      const ref = userDocument(uid, "dtfOrders", id);
      const sourceId = dtfSourceOrderId(id);
      if (!sourceId) await deleteDoc(ref);
      else await runTransaction(getFirestore(getApps()[0]), async transaction => {
        const sourceRef = userDocument(uid, "orders", sourceId);
        const source = await transaction.get(sourceRef);
        if (source.exists() && source.data().dtfStatus === "pending") transaction.update(sourceRef, { dtfStatus: "none" });
        transaction.delete(ref);
      });
    }
    catch { throw new Error("Não foi possível excluir o pedido DTF."); }
    showToast("Pedido DTF excluído");
  };

  const separateDtf = async (id: string, separated: boolean) => {
    if (!uid || dtfConnection !== "live") throw new Error("Aguarde a sincronização dos pedidos DTF.");
    try { await updateDoc(userDocument(uid, "dtfOrders", id), { separated, updatedAt: serverTimestamp() }); }
    catch { throw new Error("Não foi possível salvar a separação do pedido DTF."); }
  };

  const updateDtfPrints = async (id: string, change: DtfPrintChange) => {
    if (!uid || dtfConnection !== "live") throw new Error("Aguarde a sincronização dos pedidos DTF.");
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const reference = userDocument(uid, "dtfOrders", id);
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists()) throw new Error("Este metro DTF já foi removido.");
      transaction.update(reference, { printsData: changeDtfPrints(snapshot.data().printsData, change), updatedAt: serverTimestamp() });
    });
  };

  const updateRestock = async (id: string, change: RestockChange) => {
    if (!uid || firebaseState !== "live") throw new Error("Aguarde a sincronização do estoque.");
    if(change.type==="toggle"&&change.completed)preparePaymentSound(uid);
    let completedNow=false;
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const reference = userDocument(uid, "notes", id);
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists()) throw new Error("Este item já foi removido.");
      completedNow=change.type==="toggle"&&change.completed&&!restockTasks([{...snapshot.data(),id} as BusinessNote])[0]?.completed;
      const value = changeRestockNote({ ...snapshot.data(), id } as BusinessNote, change);
      transaction.update(reference, { ...value, updatedAt: serverTimestamp() });
    });
    if(completedNow)activitySucceeded({uid,title:"Estoque reposto",description:stockItems.find(item=>item.id===id)?.title||"Reposição concluída",kind:"milestone"});
  };

  const saveRestock = async (input: RestockInput, id?: string) => {
    if (!uid || firebaseState !== "live") throw new Error("Aguarde a sincronização do estoque.");
    if (id) await updateRestock(id, { type: "edit", ...input });
    else await setDoc(userDocument(uid, "notes", restockPrefix + makeId()), { ...newRestockNote(input), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  };

  const saveTask = async (title: string, id?: string, customerId = "") => {
    if (!uid || taskConnection !== "live") throw new Error("Aguarde a sincronização dos afazeres.");
    const clean = title.trim();
    if (!clean || clean.length > 200) throw new Error("Escreva uma tarefa de até 200 caracteres.");
    if (customerId && !customers.some(customer => customer.id === customerId && !customer.archived) && !tasks.some(task => task.id === id && task.customerId === customerId)) throw new Error("Cliente indisponível.");
    const ref = id ? userDocument(uid, "tasks", id) : doc(userCollection(uid, "tasks"));
    const write = id ? updateDoc(ref, { title: clean, customerId: customerId || deleteField() })
      : setDoc(ref, { title: clean, ...(customerId ? { customerId } : {}), completed: false, createdAt: serverTimestamp(), completedAt: null });
    await acceptFirestoreWrite(ref, write, () => showToast("O servidor não aceitou a alteração do afazer."));
  };

  const toggleTask = async (id: string, completed: boolean) => {
    if (!uid || taskConnection !== "live") throw new Error("Aguarde a sincronização dos afazeres.");
    if(completed)preparePaymentSound(uid);
    const ref = userDocument(uid, "tasks", id);
    await acceptFirestoreWrite(ref, updateDoc(ref, { completed, completedAt: completed ? Timestamp.now() : null }), () => showToast("O servidor não aceitou a alteração do afazer."));
    const task=tasks.find(item=>item.id===id);
    if(completed && task && !task.completed){const allDone=tasks.every(item=>item.id===id||item.completed);const periodTasks=tasks.filter(item=>!item.completed||taskCompletionMonth(item)===calendarDate.slice(0,7));activitySucceeded({uid,title:allDone?"Afazeres em dia!":"Afazer concluído",description:task.title,kind:allDone?"milestone":"tick",progress:Math.round(periodTasks.filter(item=>item.id===id||item.completed).length/periodTasks.length*100),previousProgress:Math.round(periodTasks.filter(item=>item.completed).length/periodTasks.length*100)});}
  };

  const deleteTask = async (id: string) => {
    if (!uid || taskConnection !== "live") throw new Error("Aguarde a sincronização dos afazeres.");
    const ref = userDocument(uid, "tasks", id);
    await acceptFirestoreWrite(ref, deleteDoc(ref), () => showToast("O servidor não aceitou a exclusão do afazer."), true);
  };

  const saveHistory = async (input: HistoryInput, id?: string) => {
    if (!uid || historyConnection !== "live") throw new Error("Aguarde a sincronização do histórico.");
    validateHistoryInput(input);
    if (id && !historyEntries.some(entry => entry.id === id && entry.source === "manual")) throw new Error("Este registro já foi removido.");
    try {
      if (id) await updateDoc(userDocument(uid, "historyEntries", id), input);
      else await addDoc(userCollection(uid, "historyEntries"), { ...input, source: "manual" });
    } catch {
      throw new Error("Não foi possível salvar o registro. Confira a conexão e tente novamente.");
    }
    showToast(id ? "Registro atualizado" : "Registro adicionado ao histórico");
  };

  const deleteHistory = async (id: string) => {
    if (!uid || historyConnection !== "live") throw new Error("Aguarde a sincronização do histórico.");
    if (!historyEntries.some(entry => entry.id === id && entry.source === "manual")) return;
    try { await deleteDoc(userDocument(uid, "historyEntries", id)); }
    catch { throw new Error("Não foi possível excluir o registro."); }
    showToast("Registro excluído");
  };

  const updateMaterialPurchase = async (id: string, materialIds: string[], mode: "complete" | "reopen" | "date", date = historyDate(Date.now()), purchase?: MaterialPurchaseInput[]) => {
    if (!uid) throw new Error("Entre na sua conta para registrar a compra.");
    if(mode==="complete")preparePaymentSound(uid);
    let completedNow=false;
    const noteRef = userDocument(uid, "notes", id);
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const snapshot = await transaction.get(noteRef);
      if (!snapshot.exists()) throw new Error("Esta anotação foi removida.");
      const note = snapshot.data() as BusinessNote;
      const sourceOrder = orders.find(order => order.id === notePhotoOrderId(readDocument(note.content), orders, customers));
      const previous = new Set(note.purchasedMaterialIds);
      const selected = new Set(materialIds);
      const purchaseById = new Map(purchase?.map(item => [item.id, item]));
      const noteMaterials = note.materials ?? [];
      if (mode === "complete" && (selected.size !== purchaseById.size || noteMaterials.filter(item => selected.has(item.id) && !previous.has(item.id)).length !== selected.size)) throw new Error("A compra mudou. Reabra a conferência.");
      const materials = noteMaterials.map(material => {
        if (!selected.has(material.id)) return material;
        if (mode === "complete") {
          const input = purchaseById.get(material.id);
          if (!input) throw new Error("Confira os dados da compra.");
          return confirmMaterialPurchase(forecastMaterial(material, sourceOrder?.orderKind ? undefined : sourceOrder?.quantity), input, date);
        }
        if (mode === "reopen") {
          const plan = { ...material };
          delete plan.actualCost;
          delete plan.actualQuantities;
          delete plan.purchaseFreight;
          delete plan.purchaseDate;
          delete plan.linkedExpenseIds;
          delete plan.linkedExpenseAmount;
          return plan;
        }
        return material;
      });
      const targets = materials.filter(material => selected.has(material.id) && previous.has(material.id) === (mode !== "complete"));
      completedNow=mode==="complete"&&targets.length>0;
      const refs = targets.map(material => userDocument(uid, "historyEntries", materialHistoryId(id, material.id)));
      const existing = mode === "date" ? await Promise.all(refs.map(ref => transaction.get(ref))) : [];

      for (const [index, material] of targets.entries()) {
        const ref = refs[index];
        if (mode === "reopen") transaction.delete(ref);
        else if (!existing[index]?.exists()) {
          const entry = fabricHistoryEntry(note, material, date);
          if (entry) transaction.set(ref, entry);
        }
      }
      if (mode !== "date") transaction.update(noteRef, { materials, purchasedMaterialIds: updatePurchasedMaterials(materials, note.purchasedMaterialIds, materialIds, mode === "complete"), updatedAt: serverTimestamp() });
    });
    if(completedNow)activitySucceeded({uid,title:"Compra concluída",description:notes.find(note=>note.id===id)?.title||"Materiais comprados",kind:"milestone"});
  };

  const reviewPurchaseCost = async (input: PurchaseCostInput) => {
    if (firebaseState !== "live") throw new Error("Aguarde a conexão.");
    if (![input.amount, input.freight].every(value => Number.isFinite(value) && value >= 0 && value <= 100000000) || input.amount + input.freight > 100000000 || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || input.date > calendarDate) throw new Error("Confira os valores e a data.");
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const ref = userDocument(uid, "notes", input.noteId);
      const expenseIds = [...new Set(input.expenseIds)];
      const [snapshot, expenseDocs, otherNotes] = await Promise.all([
        transaction.get(ref),
        Promise.all(expenseIds.map(id => transaction.get(userDocument(uid, "transactions", id)))),
        Promise.all(notes.filter(note => note.id !== input.noteId && note.materials?.length).map(note => transaction.get(userDocument(uid, "notes", note.id)))),
      ]);
      if (!snapshot.exists()) throw new Error("A anotação foi removida.");
      const note = { ...snapshot.data(), id: snapshot.id } as BusinessNote;
      const material = note.materials?.find(item => item.id === input.materialId);
      if (!material || JSON.stringify(toDraft(note).materials.find(item => item.id === material.id)) !== input.expected || !note.purchasedMaterialIds?.includes(material.id)) throw new Error("A compra mudou. Reabra a conferência.");
      const orderId = notePhotoOrderId(readDocument(note.content), orders, customers);
      const expenses = expenseDocs.map(snapshot => snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } as Transaction : undefined);
      if (expenses.some(item => !item || !orderId || item.orderId !== orderId || item.type !== "expense" || item.source === "customer_refund" || item.category === "Costura")) throw new Error("Há pagamentos inválidos para esta compra.");
      const reused = otherNotes.flatMap(snapshot => snapshot.exists() ? (snapshot.data().materials ?? []) as NoteMaterial[] : []).concat(note.materials?.filter(item => item.id !== material.id) ?? []);
      if (reused.some(item => item.linkedExpenseIds?.some(id => input.expenseIds.includes(id)))) throw new Error("Um dos pagamentos já pertence a outra compra.");
      const linkedTotal = roundMoney(expenses.reduce((sum, item) => sum + (item?.amount ?? 0), 0));
      if (linkedTotal > roundMoney(input.amount + input.freight)) throw new Error("Os pagamentos selecionados ultrapassam o custo real informado.");
      const reviewed = { ...material, actualCost: roundMoney(input.amount), purchaseFreight: roundMoney(input.freight), purchaseDate: input.date, linkedExpenseIds: [...new Set(input.expenseIds)], linkedExpenseAmount: linkedTotal };
      transaction.update(ref, { materials: note.materials!.map(item => item.id === material.id ? reviewed : item), updatedAt: serverTimestamp() });
      if (reviewed.actualQuantities) {
        const entry = fabricHistoryEntry(note, reviewed, input.date);
        if (entry) transaction.set(userDocument(uid, "historyEntries", materialHistoryId(input.noteId, material.id)), entry);
      }
    });
  };

  const markCharged = async (order: Order) => {
    if (firebaseState !== "live") throw new Error("Aguarde a conexão.");
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const ref = userDocument(uid, "orders", order.id);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists() || snapshot.data().status === "Orçamento" || snapshot.data().paid >= snapshot.data().total) throw new Error("Este pedido não tem saldo para cobrança.");
      transaction.update(ref, { lastChargedAt: calendarDate });
    });
  };

  const confirmOrderCosts = async (order: Order, fingerprint: string) => {
    if (firebaseState !== "live") throw new Error("Aguarde a conexão.");
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const ref = userDocument(uid, "orders", order.id);
      const [source, latestNotes, latestTransactions] = await Promise.all([
        transaction.get(ref),
        Promise.all(notes.map(note => transaction.get(userDocument(uid, "notes", note.id)))),
        Promise.all(transactions.map(item => transaction.get(userDocument(uid, "transactions", item.id)))),
      ]);
      if (!source.exists()) throw new Error("O pedido foi removido.");
      const raw = { ...source.data(), id: source.id } as Order;
      const currentNotes = latestNotes.filter(doc => doc.exists()).map(doc => ({ ...doc.data(), id: doc.id }) as BusinessNote);
      const currentTransactions = latestTransactions.filter(doc => doc.exists()).map(doc => ({ ...doc.data(), id: doc.id }) as Transaction);
      const currentOrders = synchronizedOrderQuantities(storedOrders.map(item => item.id === raw.id ? raw : item), currentNotes, customers);
      const current = currentOrders.find(item => item.id === raw.id)!;
      const data = operationCosts(currentOrders, currentNotes, customers, currentTransactions);
      const result = orderResult(current, data.costs.get(raw.id), data.sewing.get(raw.id));
      if (current.status === "Orçamento" || result.missing.length || result.fingerprint !== fingerprint) throw new Error("Há custos pendentes ou valores alterados. Confira os registros antes de confirmar.");
      transaction.update(ref, { costsConfirmedAt: calendarDate, costsFingerprint: result.fingerprint });
    });
  };

  const saveMonthlyClosing = async (report: MonthlyClosingReport) => {
    if (firebaseState !== "live" || historyConnection !== "live") throw new Error("Aguarde a sincronização do histórico.");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(report.month) || report.month > calendarDate.slice(0,7)) throw new Error("Mês inválido.");
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const ref = userDocument(uid, "monthlyClosings", report.month);
      const [existing, orderDocs, noteDocs, customerDocs, transactionDocs, billDocs] = await Promise.all([
        transaction.get(ref),
        Promise.all(storedOrders.map(item => transaction.get(userDocument(uid, "orders", item.id)))),
        Promise.all(notes.map(item => transaction.get(userDocument(uid, "notes", item.id)))),
        Promise.all(customers.map(item => transaction.get(userDocument(uid, "customers", item.id)))),
        Promise.all(transactions.map(item => transaction.get(userDocument(uid, "transactions", item.id)))),
        Promise.all(bills.map(item => transaction.get(userDocument(uid, "bills", item.id)))),
      ]);
      if (existing.exists()) throw new Error("Este mês já foi guardado. Consulte o fechamento salvo.");
      const latestOrders = orderDocs.filter(item => item.exists()).map(item => ({ ...item.data(), id: item.id, status: normalizeOrderStatus(item.data().status) }) as Order);
      const latestNotes = noteDocs.filter(item => item.exists()).map(item => ({ ...item.data(), id: item.id }) as BusinessNote);
      const latestCustomers = customerDocs.filter(item => item.exists()).map(item => ({ ...item.data(), id: item.id }) as Customer);
      const latestTransactions = transactionDocs.filter(item => item.exists()).map(item => ({ ...item.data(), id: item.id }) as Transaction);
      const latestBills = billDocs.filter(item => item.exists()).map(item => ({ ...item.data(), id: item.id }) as Bill);
      const effective = synchronizedOrderQuantities(latestOrders, latestNotes, latestCustomers);
      const current = monthlyClosing({ orders: effective, notes: latestNotes, customers: latestCustomers, transactions: latestTransactions, bills: latestBills }, report.month, calendarDate);
      if (JSON.stringify(current) !== JSON.stringify(report)) throw new Error("Os dados mudaram durante a revisão. Confira a versão atualizada e tente novamente.");
      const snapshot = JSON.stringify(current);
      if (snapshot.length > 900000) throw new Error("O mês contém registros demais para um fechamento único.");
      transaction.set(ref, { month: report.month, snapshot, createdAt: serverTimestamp() });
    });
  };

  const saveOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingOrder || firebaseState !== "live")
      return showToast("Firestore ainda não está conectado");
    const form = new FormData(event.currentTarget);
    const editChecklistAfterSave = event.currentTarget.dataset.nextAction === "checklist";
    const readCost = (key: string) => {
      const raw = String(form.get(key) ?? "").trim();
      if (!raw) return null;
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0 || value > 100000000) throw new Error("Confira os custos do pedido.");
      return roundMoney(value);
    };
    const updatedOrder = {
      ...(!editingOrder.orderKind ? { childQuantity: Number(form.get("childQuantity")) } : {}),
      paymentDueDate: String(form.get("paymentDueDate") || "") || null,
      dtfCost: readCost("dtfCost"),
      otherCost: readCost("otherCost"),
      ...readShirtMix(form),
      customer: String(form.get("customer")).trim(),
      phone: String(form.get("phone") || ""),
      product: String(form.get("product")),
      quantity: Number(form.get("quantity")),
      ...(String(form.get("unitPrice") || "").trim() !== ""
        ? {
            unitPrice:
              form.get("pricingMode") === "quantity"
                ? suggestedShirtPrice(Number(form.get("quantity")))
                : Number(form.get("unitPrice")),
            childQuantity: Number(form.get("childQuantity")),
          childUnitPrice: String(form.get("childUnitPrice") ?? "") === "" ? null : Number(form.get("childUnitPrice")),
            totalAdjustment: Number(form.get("totalAdjustment") || 0),
            pricingMode:
              form.get("pricingMode") === "quantity"
                ? ("quantity" as const)
                : ("manual" as const),
          }
        : {}),
      total: Number(form.get("total")),
      paid: Number(form.get("paid")),
      dueDate: String(form.get("dueDate")),
      status: String(form.get("status")) as OrderStatus,
      dtfStatus: String(form.get("dtfStatus")) as OrderDtfStatus,
      notes: String(form.get("notes") || ""),
      photoData: String(form.get("photoData") || ""),
    };
    if (editingOrder.orderKind) {
      Object.assign(updatedOrder, readSpecialOrder(form, editingOrder.orderKind));
      if (editingOrder.orderKind === "collection") updatedOrder.status = "Pronto";
      if (!orderStages(editingOrder).some(stage => stage === updatedOrder.status)) throw new Error("Confira a etapa do pedido.");
    }
    if (!updatedOrder.customer || updatedOrder.customer.length > 120) throw new Error("Confira o nome do cliente.");
    if (!editingOrder.orderKind && (!Number.isInteger(updatedOrder.quantity) || updatedOrder.quantity < 1 || updatedOrder.quantity > 1000000 || !Number.isInteger(updatedOrder.childQuantity) || updatedOrder.childQuantity! < 0 || updatedOrder.childQuantity! > updatedOrder.quantity)) throw new Error("Confira a quantidade total e a quantidade infantil.");
    if (updatedOrder.paymentDueDate && !/^\d{4}-\d{2}-\d{2}$/.test(updatedOrder.paymentDueDate)) throw new Error("Confira a data combinada para pagamento.");
    if (updatedOrder.shirtType === "mixed" && updatedOrder.unitPrice === undefined) throw new Error("Informe o preço base da camisa.");
    if (updatedOrder.unitPrice !== undefined) {
      const pricing = { ...updatedOrder, unitPrice: updatedOrder.unitPrice };
      validateShirtOrderPrice(pricing);
      updatedOrder.total = shirtOrderPrice(pricing).total;
    }
    const partialPayment = Number(form.get("partialPayment") || 0);
    const previousPaid = updatedOrder.paid;
    updatedOrder.paid = roundMoney(previousPaid + partialPayment);
    if (!Number.isFinite(partialPayment) || !Number.isFinite(previousPaid) || previousPaid < 0 || partialPayment < 0 || (partialPayment > 0 && (updatedOrder.status === "Orçamento" || editingOrder.status === "Orçamento" || updatedOrder.paid > updatedOrder.total))) throw new Error("Confira o valor do pagamento e o saldo do pedido.");
    if (updatedOrder.paid < 0 || (updatedOrder.paid > updatedOrder.total && updatedOrder.paid > editingOrder.paid))
      throw new Error("O recebido excede o total do pedido.");
    const db = getFirestore(getApps()[0]);
    const customerKey =
      updatedOrder.customer
        .toLocaleLowerCase("pt-BR")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || editingOrder.id;
    await runTransaction(db, async (transaction) => {
      const orderRef = userDocument(uid, "orders", editingOrder.id);
      const [current,latestNotes] = await Promise.all([transaction.get(orderRef),Promise.all(
        notes
          .filter((note) => note.id !== sewingNoteId && notePhotoOrderId(readDocument(note.content),storedOrders,customers)===editingOrder.id)
          .map((note) => transaction.get(userDocument(uid, "notes", note.id))),
      )]);
      if (!current.exists()) throw new Error("Este pedido foi excluído.");
      const sourceNotes = latestNotes
        .filter((note) => note.exists())
        .map((note) => ({ ...note.data(), id: note.id }) as BusinessNote);
      const latestRaw = { ...current.data(), id: current.id } as Order;
      const effective = synchronizedOrderQuantities(
        storedOrders.map((order) =>
          order.id === latestRaw.id ? latestRaw : order,
        ),
        sourceNotes,
        customers,
      ).find((order) => order.id === latestRaw.id)!;
      if (
        current.data().paid !== editingOrder.paid ||
        (effective.dtfCost ?? null) !== (editingOrder.dtfCost ?? null) ||
        (effective.otherCost ?? null) !== (editingOrder.otherCost ?? null) ||
        (latestRaw.paymentDueDate ?? null) !== (editingOrder.paymentDueDate ?? null) ||
        (effective.childUnitPrice ?? null) !== (editingOrder.childUnitPrice ?? null) ||
        effective.shirtType !== editingOrder.shirtType ||
        (effective.poloQuantity ?? null) !== (editingOrder.poloQuantity ?? null) ||
        (partialPayment > 0 && effective.status === "Orçamento") ||
        effective.total !== editingOrder.total ||
        (effective.childQuantity ?? 0) !== (editingOrder.childQuantity ?? 0) ||
        effective.quantity !== editingOrder.quantity
      ) {
        throw new Error(
          "O valor do pedido mudou. Feche a edição, confira os valores e tente novamente.",
        );
      }
      const linkedPayments = transactions.filter(
        (item) => item.orderId === editingOrder.id,
      );
      const quantitiesChanged = updatedOrder.quantity !== editingOrder.quantity || (updatedOrder.childQuantity ?? 0) !== (editingOrder.childQuantity ?? 0);
      const manualQuantity = effective.checklistQuantity !== undefined && (quantitiesChanged ||
        (latestRaw.quantityOverride?.checklistQuantity === effective.checklistQuantity && latestRaw.quantityOverride?.checklistChildQuantity === effective.checklistChildQuantity));
      const quantityOverride = manualQuantity && (updatedOrder.quantity !== effective.checklistQuantity || (updatedOrder.childQuantity ?? 0) !== effective.checklistChildQuantity)
        ? { checklistQuantity: effective.checklistQuantity!, checklistChildQuantity: effective.checklistChildQuantity ?? 0 } : null;
      const orderPatch=changedFields(current.data(),{
        ...updatedOrder,
        ...(quantityOverride || latestRaw.quantityOverride ? { quantityOverride } : {}),
        ...(effective.checklistQuantity !== undefined && latestRaw.shirtType === "mixed" && updatedOrder.shirtType === "mixed"
          && updatedOrder.poloQuantity === poloPieces(effective) ? { poloQuantity: latestRaw.poloQuantity ?? updatedOrder.poloQuantity } : {}),
        deliveredAt: updatedOrder.status === "Entregue" ? (latestRaw.deliveredAt ?? (latestRaw.status === "Entregue" ? null : calendarDate)) : null,
        quantity:
          effective.checklistQuantity !== undefined && !manualQuantity
            ? current.data().quantity
            : updatedOrder.quantity,
        ...(effective.checklistQuantity !== undefined && !manualQuantity
          ? { childQuantity: current.data().childQuantity || 0 }
          : {}),
        photoData:
          updatedOrder.photoData === editingOrder.photoData
            ? (current.data().photoData ?? updatedOrder.photoData)
            : updatedOrder.photoData,
      });
      if(Object.keys(orderPatch).length)transaction.update(orderRef,orderPatch);
      const existingCustomer = customers.find(
        (customer) =>
          customerNameKey(customer.name) ===
          customerNameKey(updatedOrder.customer),
      );
      if(!existingCustomer || updatedOrder.customer!==editingOrder.customer || updatedOrder.phone!==editingOrder.phone)transaction.set(
        userDocument(uid, "customers", existingCustomer?.id ?? customerKey),
        { name: updatedOrder.customer, phone: updatedOrder.phone },
        { merge: true },
      );
      if (previousPaid !== editingOrder.paid) {
        const manual = linkedPayments.filter(
          (item) => !item.source || item.source === "order_payment",
        );
        const recorded = roundMoney(
          linkedPayments
            .filter(
              (item) =>
                item.type === "income" &&
                item.source &&
                item.source !== "order_payment",
            )
            .reduce((sum, item) => sum + item.amount, 0) - linkedPayments.filter(item => item.source === "customer_refund").reduce((sum,item)=>sum+item.amount,0),
        );
        const amount = roundMoney(previousPaid - recorded);
        if (amount < 0)
          throw new Error(
            "O valor é menor que os recebimentos já registrados para este pedido.",
          );
        const payment = {
          description: `Entrada · ${updatedOrder.customer}`,
          amount,
          type: "income",
          account: "business",
          category: "Vendas",
          orderId: editingOrder.id,
        };
        if (amount > 0) {
          if (manual[0])
            transaction.update(
              userDocument(uid, "transactions", manual[0].id),
              payment,
            );
          else
            transaction.set(doc(userCollection(uid, "transactions")), {
              ...payment,
              source: "order_payment",
              transactionDate: localDateValue(),
              createdAt: serverTimestamp(),
            });
        }
        manual
          .slice(amount > 0 ? 1 : 0)
          .forEach((item) =>
            transaction.delete(userDocument(uid, "transactions", item.id)),
          );
      }
      if (partialPayment > 0) transaction.set(doc(userCollection(uid, "transactions")), {
        description: "Pagamento parcial · " + updatedOrder.customer,
        amount: roundMoney(partialPayment), type: "income", account: "business", category: "Vendas",
        orderId: editingOrder.id, source: "customer_receipt", transactionDate: localDateValue(), createdAt: serverTimestamp(),
      });
    });
    setEditingOrder(null);
    showToast("Pedido e financeiro atualizados");
    if (editChecklistAfterSave) await openProductionList({ ...editingOrder, ...updatedOrder });
  };

  const receiveOrder = async (order: Order, input: OrderReceiptInput) => {
    if (firebaseState !== "live" || !navigator.onLine) throw new Error("Conecte-se e aguarde a sincronização para registrar o pagamento.");
    const key = customerNameKey(order.customer);
    const related = storedOrders.filter(item => customerNameKey(item.customer) === key);
    const relatedIds = new Set([...related.map(item => item.id), order.id]);
    const customer = customers.find(item => customerNameKey(item.name) === key && !item.archived) ?? customers.find(item => customerNameKey(item.name) === key);
    if (customer && readFinanceIntents(uid).some(item => item.kind !== "bill" && item.customerId === customer.id)) throw new Error("Confira o recebimento pendente deste cliente antes de adicionar outro.");
    if (!/^[a-zA-Z0-9-]{1,80}$/.test(input.id)) throw new Error("Identificação de pagamento inválida.");
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const paymentRef = userDocument(uid, "transactions", "order-receipt-" + input.id);
      const previous = await transaction.get(paymentRef);
      if (previous.exists()) {
        const receipt = previous.data();
        if (receipt.orderId !== order.id || receipt.amount !== input.amount || receipt.transactionDate !== input.date) throw new Error("Este pagamento já foi registrado com outros dados.");
        return;
      }
      const [sources, sourceNotes, customerSource] = await Promise.all([
        Promise.all([...relatedIds].map(id => transaction.get(userDocument(uid, "orders", id)))),
        Promise.all(notes.filter(note => note.id !== sewingNoteId && relatedIds.has(notePhotoOrderId(readDocument(note.content), storedOrders, customers) ?? "")).map(note => transaction.get(userDocument(uid, "notes", note.id)))),
        customer ? transaction.get(userDocument(uid, "customers", customer.id)) : Promise.resolve(null),
      ]);
      const liveOrders = sources.filter(item => item.exists()).map(item => ({ ...item.data(), id: item.id }) as Order);
      const liveNotes = sourceNotes.filter(item => item.exists()).map(item => ({ ...item.data(), id: item.id }) as BusinessNote);
      const currentCustomer = customerSource?.exists() ? { ...customerSource.data(), id: customerSource.id } as Customer : customer;
      const effective = synchronizedOrderQuantities(liveOrders, liveNotes, customers);
      const current = effective.find(item => item.id === order.id);
      if (!current || customerNameKey(current.customer) !== key || current.paid !== order.paid || current.total !== order.total) throw new Error("O pedido mudou. Confira os valores atualizados e tente novamente.");
      const receipt = orderReceipt(effective, currentCustomer, order.id, input, calendarDate);
      transaction.update(userDocument(uid, "orders", order.id), { paid: receipt.paid, total: receipt.total });
      transaction.set(paymentRef, { description: "Pagamento parcial · " + current.customer, amount: receipt.amount, type: "income", account: "business", category: "Vendas", orderId: order.id, ...(currentCustomer ? { customerId: currentCustomer.id } : {}), source: "customer_receipt", transactionDate: input.date, createdAt: serverTimestamp() });
    });
    showToast("Pagamento registrado. Pedido e financeiro atualizados.");
  };

  const saveCustomerValues = async (
    customer: CustomerBalance,
    total: number,
    pending: number,
  ) => {
    if (firebaseState !== "live")
      throw new Error("Firestore ainda não está conectado");
    const key = customerNameKey(customer.name);
    const related = orders.filter(
      (order) => customerNameKey(order.customer) === key,
    );
    await runTransaction(getFirestore(getApps()[0]), async (transaction) => {
      const reference = userDocument(uid, "customers", customer.id);
      const snapshot = await transaction.get(reference);
      const orderSnapshots = await Promise.all(
        related.map((order) =>
          transaction.get(userDocument(uid, "orders", order.id)),
        ),
      );
      const sourceOrders = orderSnapshots
        .filter((item) => item.exists())
        .map((item) => ({ ...item.data(), id: item.id }) as Order);
      const noteSnapshots = await Promise.all(
        notes
          .filter((note) => note.id !== sewingNoteId)
          .map((note) => transaction.get(userDocument(uid, "notes", note.id))),
      );
      const liveNotes = noteSnapshots
        .filter((note) => note.exists())
        .map((note) => ({ ...note.data(), id: note.id }) as BusinessNote);
      const currentOrders = synchronizedOrderQuantities(
        [
          ...storedOrders.filter(
            (order) => !related.some((item) => item.id === order.id),
          ),
          ...sourceOrders,
        ],
        liveNotes,
        customers,
      ).filter((order) => customerNameKey(order.customer) === key);
      const current = snapshot.exists()
        ? ({ ...snapshot.data(), id: snapshot.id } as Customer)
        : customer;
      const [balance] = customerBalances([current], currentOrders);
      if (
        current.archived ||
        balance.total !== customer.total ||
        balance.pending !== customer.pending
      ) {
        throw new Error(
          "Os valores do cliente mudaram. Abra a edição novamente para conferir o saldo atualizado.",
        );
      }
      transaction.set(
        reference,
        {
          name: current.name,
          phone: current.phone,
          ...customerAdjustments(total, pending, currentOrders),
        },
        { merge: true },
      );
    });
    showToast("Valores do cliente atualizados");
  };

  const deleteCustomer = async (customer: CustomerBalance) => {
    if (!window.confirm("Excluir o cliente “" + customer.name + "”? Os pedidos ficam no histórico e este cliente deixará de compor o total a receber.")) return;
    if (firebaseState !== "live") throw new Error("Firestore ainda não está conectado");
    // A tombstone prevents historical orders from recreating a deleted customer.
    const batch = writeBatch(getFirestore(getApps()[0]));
    const matches = customers.filter((item) => customerNameKey(item.name) === customerNameKey(customer.name));
    if (!matches.length) matches.push(customer);
    matches.forEach((item) => batch.set(userDocument(uid, "customers", item.id), { name: item.name, phone: item.phone, archived: true }, { merge: true }));
    await batch.commit();
    showToast("Cliente excluído");
  };

  const receiveCustomer = async (customer: CustomerBalance, refund = false) => {
    const amount = refund ? customer.credit ?? 0 : customer.pending;
    if (amount <= 0 || !window.confirm(refund ? "Registrar devolução de " + displayMoney(amount) + " para " + customer.name + "?" : "Confirmar o recebimento de " + displayMoney(amount) + " de " + customer.name + "?")) return;
    const date = localDateValue();
    const intent: Extract<FinanceIntent, { kind: "receipt" | "refund" }> = {
      id: crypto.randomUUID(), kind: refund ? "refund" : "receipt", label: (refund ? "Devolução · " : "Recebimento · ") + customer.name,
      amount, date, customerId: customer.id, orderState: receiptOrderState(orders.filter(order => customerNameKey(order.customer) === customerNameKey(customer.name))),
    };
    if (firebaseState !== "live" || !navigator.onLine) {
      savePendingFinance(intent);
      return;
    }
    if (readFinanceIntents(uid).some(item => item.kind !== "bill" && item.customerId === customer.id))
      throw new FinanceIntentConflict("Confira o lançamento pendente deste cliente.");
    try { await commitCustomerReceipt(customer, { amount, date, refund, intent }); }
    catch (cause) { if (financeConnectionFailure(cause)) savePendingFinance(intent); else throw cause; }
  };

  const commitCustomerReceipt = async (customer: CustomerBalance, { amount, date, refund, intent }: {
    amount: number; date: string; refund: boolean;
    intent?: Extract<FinanceIntent, { kind: "receipt" | "refund" }>;
  }) => {
    const related = orders.filter(
      (order) =>
        customerNameKey(order.customer) === customerNameKey(customer.name),
    );
    if (related.length > 180) throw new FinanceIntentConflict("Receba os pedidos em lotes menores.");
    await runTransaction(getFirestore(getApps()[0]), async (transaction) => {
      const marker = intent && userDocument(uid, "financeIntentReceipts", intent.id);
      if (marker && (await transaction.get(marker)).exists()) return;
      const customerRef = userDocument(uid, "customers", customer.id);
      const customerSnapshot = await transaction.get(customerRef);
      const orderSnapshots = await Promise.all(
        related.map((order) =>
          transaction.get(userDocument(uid, "orders", order.id)),
        ),
      );
      const sourceOrders = orderSnapshots
        .filter((snapshot) => snapshot.exists())
        .map((snapshot) => ({ ...snapshot.data(), id: snapshot.id }) as Order);
      const noteSnapshots = await Promise.all(
        notes
          .filter((note) => note.id !== sewingNoteId)
          .map((note) => transaction.get(userDocument(uid, "notes", note.id))),
      );
      const liveNotes = noteSnapshots
        .filter((note) => note.exists())
        .map((note) => ({ ...note.data(), id: note.id }) as BusinessNote);
      const currentOrders = synchronizedOrderQuantities(
        [
          ...storedOrders.filter(
            (order) => !related.some((item) => item.id === order.id),
          ),
          ...sourceOrders,
        ],
        liveNotes,
        customers,
      ).filter(
        (order) =>
          customerNameKey(order.customer) === customerNameKey(customer.name),
      );
      const current = customerSnapshot.exists()
        ? ({ ...customerSnapshot.data(), id: customerSnapshot.id } as Customer)
        : customer;
      if (intent && (current.archived || receiptOrderState(currentOrders) !== intent.orderState))
        throw new FinanceIntentConflict("Os pedidos do cliente mudaram. Confira o saldo antes de lançar novamente.");
      if (marker) transaction.set(marker, { createdAt: serverTimestamp() });
      if (refund) {
        const credit = customerBalances([current], currentOrders)[0]?.credit ?? 0;
        if (current.archived || credit !== amount) throw new FinanceIntentConflict("O crédito mudou. Confira o saldo atualizado.");
        for (const update of customerRefund(credit, currentOrders)) {
          transaction.update(userDocument(uid,"orders",update.id), {paid:update.paid});
          transaction.set(doc(userCollection(uid,"transactions")), {
            description:"Devolução · "+current.name, amount:update.amount, type:"expense", account:"business",
            category:"Devoluções", source:"customer_refund", orderId:update.id, customerId:current.id, transactionDate:date, createdAt:serverTimestamp(),
          });
        }
        return;
      }
      if ((customerBalances([current], currentOrders)[0]?.pending ?? 0) !== roundMoney(amount))
        throw new FinanceIntentConflict(
          "O saldo mudou. Confira o valor atualizado e tente novamente.",
        );
      const receipt = customerReceipt(current, currentOrders);
      for (const payment of receipt.payments) {
        transaction.update(userDocument(uid, "orders", payment.orderId), {
          paid: payment.paid,
          total: currentOrders.find((order) => order.id === payment.orderId)!
            .total,
        });
        transaction.set(doc(userCollection(uid, "transactions")), {
          description: "Recebimento · " + current.name,
          amount: payment.amount,
          type: "income",
          account: "business",
          category: "Vendas",
          source: "customer_receipt",
          customerId: current.id,
          orderId: payment.orderId,
          transactionDate: date,
          createdAt: serverTimestamp(),
        });
      }
      if (receipt.unallocated > 0)
        transaction.set(doc(userCollection(uid, "transactions")), {
          description: "Recebimento · " + current.name,
          amount: receipt.unallocated,
          type: "income",
          account: "business",
          category: "Vendas",
          source: "customer_receipt",
          customerId: current.id,
          transactionDate: date,
          createdAt: serverTimestamp(),
        });
      transaction.set(
        customerRef,
        { name: current.name, phone: current.phone, ...receipt.adjustments },
        { merge: true },
      );
    });
    showToast(refund ? "Devolução registrada" : "Recebimento e pedidos atualizados");
  };

  const saveBill = async (bill: Bill | null, input: BillInput) => {
    if (firebaseState !== "live") throw new Error("Firestore ainda não está conectado");
    if (!input.description || !input.category || !Number.isFinite(input.amount) || input.amount <= 0) throw new Error("Preencha a descrição e um valor válido.");
    if (bill) {
      await runTransaction(getFirestore(getApps()[0]), async transaction => {
        const reference = userDocument(uid, "bills", bill.id);
        const snapshot = await transaction.get(reference);
        if (!snapshot.exists()) throw new Error("Esta conta foi excluída.");
        const current = { ...snapshot.data(), id: snapshot.id } as Bill;
        const settlement = billSettlementAfterEdit(current, input.billingType);
        transaction.update(reference, { ...input, dueDate: input.dueDate ?? deleteField(), totalInstallments: input.totalInstallments ?? deleteField(), ...settlement });
      });
    } else {
      await addDoc(userCollection(uid, "bills"), { ...input, paidInstallments: 0, createdAt: serverTimestamp() });
    }
    showToast(bill ? "Conta atualizada" : "Conta cadastrada");
  };

  const openProductionList = async (order: Order) => {
    if (order.orderKind === "collection") return;
    const linked = notes.filter(note => { const document = readDocument(note.content); return notePhotoOrderId(document, storedOrders, customers) === order.id && document.status !== "trash"; })
      .sort((a, b) => Number(!!readDocument(b.content).productionChecklist) - Number(!!readDocument(a.content).productionChecklist) || millis(b.updatedAt) - millis(a.updatedAt))[0];
    if (linked) { setProductionList({ order, noteId: linked.id }); return; }
    if (firebaseState !== "live") return showToast("Conecte-se para criar a lista deste pedido.");
    try {
      const noteId = `production-${order.id}`;
      await runTransaction(getFirestore(getApps()[0]), async transaction => {
        const reference = userDocument(uid, "notes", noteId);
        const existing = await transaction.get(reference);
        if (existing.exists()) {
          if (readDocument(existing.data().content).status === "trash") throw new Error("A lista deste pedido está na lixeira. Restaure-a em Anotações.");
          return;
        }
        const draft = newDraft(`${order.customer} · ${order.product}`.slice(0, 200));
        draft.category = "Produção";
        draft.document.orderId = order.id;
        draft.document.customerId = visibleCustomers.find(customer => customerNameKey(customer.name) === customerNameKey(order.customer))?.id ?? "";
        draft.document.blocks = readDocument(order.notes ?? "").blocks;
        transaction.set(reference, { ...serializeDraft(draft), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });
      setProductionList({ order, noteId });
    } catch (cause) { showToast(cause instanceof Error && !cause.name.startsWith("Firebase") ? cause.message : "Não foi possível abrir a lista. Tente novamente."); }
  };

  const savePendingFinance = (intent: FinanceIntent) => {
    if (!uid) throw new Error("Entre na sua conta para salvar a alteração.");
    if (!queueFinanceIntent(uid, intent)) throw new Error("Já existe um lançamento local para este registro. Confira no Financeiro.");
    setFinanceQueue(readFinanceIntents(uid));
    showToast("Lançamento aguardando confirmação");
  };

  const payBill = async (bill: Bill): Promise<boolean | "queued"> => {
    if (billIsSettled(bill)) return false;
    const receiving = bill.direction === "receivable";
    if (!receiving) preparePaymentSound(uid);
    if (!window.confirm("Confirmar " + (receiving ? "recebimento" : "pagamento") + " de " + displayMoney(bill.amount) + " · " + bill.description + "?")) return false;
    const paymentDate = localDateValue();
    const { id, amount, account, billingType, direction, dueDate, dueDay, paidInstallments, lastPaidMonth } = bill;
    const intent: Extract<FinanceIntent, { kind: "bill" }> = { id: crypto.randomUUID(), kind: "bill", label: bill.description, amount, date: paymentDate,
      bill: { id, amount, account, billingType, direction, dueDate, dueDay, paidInstallments, lastPaidMonth } };
    if (firebaseState !== "live" || !navigator.onLine) {
      savePendingFinance(intent);
      return "queued";
    }
    if (readFinanceIntents(uid).some(item => item.kind === "bill" && item.bill.id === bill.id))
      throw new FinanceIntentConflict("Confira o lançamento pendente desta conta.");
    try { await commitBillPayment(bill, paymentDate, intent.id); }
    catch (cause) {
      if (!financeConnectionFailure(cause)) throw cause;
      savePendingFinance(intent);
      return "queued";
    }
    if (receiving) showToast("Recebimento registrado");
    else paymentSucceeded({ uid, title: "Pagamento registrado", description: bill.description, amount: bill.amount });
    return true;
  };

  const commitBillPayment = async (bill: Extract<FinanceIntent, { kind: "bill" }>["bill"], paymentDate: string, intentId: string) => {
    const month = paymentDate.slice(0, 7);
    await runTransaction(getFirestore(getApps()[0]), async (transaction) => {
      const marker = userDocument(uid, "financeIntentReceipts", intentId);
      if ((await transaction.get(marker)).exists()) return;
      const reference = userDocument(uid, "bills", bill.id);
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists()) throw new FinanceIntentConflict("Esta conta foi excluída. Confira o Financeiro.");
      const current = { ...snapshot.data(), id: snapshot.id } as Bill;
      if (billIsSettled(current, month)) throw new FinanceIntentConflict("Esta conta já foi concluída.");
      if (current.amount !== bill.amount || current.direction !== bill.direction || current.billingType !== bill.billingType || current.account !== bill.account) {
        throw new FinanceIntentConflict("A conta mudou. Confira os dados atualizados antes de confirmar.");
      }
      if (current.dueDate !== bill.dueDate || current.dueDay !== bill.dueDay ||
        current.lastPaidMonth !== bill.lastPaidMonth || (current.paidInstallments ?? 0) !== (bill.paidInstallments ?? 0))
        throw new FinanceIntentConflict("A data ou as parcelas da conta mudaram. Confira antes de lançar novamente.");
      transaction.set(marker, { createdAt: serverTimestamp() });
      transaction.set(userDocument(uid, "transactions", billPaymentId(bill.id, current.billingType === "once" ? "once" : month)), { description: current.description, amount: current.amount, type: current.direction === "receivable" ? "income" : "expense", account: current.account, category: current.category, source: "bill", billId: current.id, transactionDate: paymentDate, createdAt: serverTimestamp() });
      transaction.update(reference, { lastPaidMonth: month, ...(current.billingType === "once" ? { settled: true } : {}), ...(current.billingType === "installment" ? { paidInstallments: (current.paidInstallments ?? 0) + 1 } : {}) });
    });
  };

  const syncPendingFinance = useEffectEvent(async () => {
    if (!uid || firebaseState !== "live" || !navigator.onLine || processingFinance.current) return;
    const pending = readFinanceIntents(uid).filter(intent => !intent.error);
    if (!pending.length) return;
    processingFinance.current = true;
    try {
      for (const intent of pending) {
        if (!navigator.onLine || clientAuth(getApps()[0]).currentUser?.uid !== uid) break;
        try {
          if (intent.kind === "bill") await commitBillPayment(intent.bill, intent.date, intent.id);
          else {
            const customer = balances.find(item => item.id === intent.customerId && !item.archived);
            if (!customer) throw new FinanceIntentConflict("Cliente indisponível. Confira o cadastro e os pedidos.");
            await commitCustomerReceipt(customer, { ...intent, refund: intent.kind === "refund", intent });
          }
          updateFinanceIntent(uid, intent);
        } catch (cause) {
          if (cause instanceof FinanceIntentConflict) updateFinanceIntent(uid, intent, cause.message);
          else if (cause && typeof cause === "object" && "code" in cause && ["permission-denied", "invalid-argument", "failed-precondition"].includes(String(cause.code)))
            updateFinanceIntent(uid, intent, "O servidor recusou este lançamento. Confira os dados e registre novamente.");
        }
      }
    } finally {
      processingFinance.current = false;
      if (clientAuth(getApps()[0]).currentUser?.uid === uid) setFinanceQueue(readFinanceIntents(uid));
    }
  });

  const hasQueuedFinance = financeQueue.some(item => !item.error);
  useEffect(() => {
    if (!uid || firebaseState !== "live" || !online || !hasQueuedFinance) return;
    void syncPendingFinance();
    const timer = setInterval(() => void syncPendingFinance(), 10000);
    return () => clearInterval(timer);
  }, [uid, firebaseState, online, hasQueuedFinance]);

  const undoBillPayment = async (bill: Bill) => {
    if (firebaseState !== "live") throw new Error("Firestore ainda não está conectado");
    const expected = currentBillExpense(bill, transactions);
    if (!window.confirm(`Desfazer o pagamento de “${bill.description}” e voltar a conta para A pagar?`)) return;
    await runTransaction(getFirestore(getApps()[0]), async transaction => {
      const reference = userDocument(uid, "bills", bill.id);
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists()) throw new Error("Esta conta foi excluída.");
      const current = { ...snapshot.data(), id: snapshot.id } as Bill;
      if (current.direction === "receivable" || !billIsSettled(current,current.lastPaidMonth || calendarDate.slice(0,7)) || current.lastPaidMonth !== bill.lastPaidMonth || current.billingType !== bill.billingType || current.paidInstallments !== bill.paidInstallments) {
        throw new Error("A conta mudou. Confira os dados atualizados antes de desfazer.");
      }
      const periods = current.lastPaidMonth ? [current.lastPaidMonth, "once"] : ["once"];
      const paymentIds=new Set([...periods.map(period=>billPaymentId(bill.id,period)),...transactions.filter(item=>item.source==="bill"&&item.billId===bill.id).map(item=>item.id)]);
      const payments = await Promise.all([...paymentIds].map(id => transaction.get(userDocument(uid, "transactions", id))));
      const livePayments=payments.flatMap(payment => payment.exists() ? [{ ...payment.data(), id: payment.id } as Transaction] : []);
      const recorded = currentBillExpense(current, livePayments);
      if (recorded?.id !== expected?.id || millis(recorded?.createdAt) !== millis(expected?.createdAt)) {
        throw new Error("O pagamento mudou. Confira os dados atualizados antes de desfazer.");
      }
      if (recorded) transaction.delete(userDocument(uid, "transactions", recorded.id));
      const reversal = billReversal(current, livePayments);
      transaction.update(reference, { ...reversal, lastPaidMonth: reversal.lastPaidMonth ?? deleteField() });
    });
    showToast("Pagamento desfeito. Conta voltou para A pagar.");
  };

  const deleteBill = async (bill: Bill, confirmed = false) => {
    if (firebaseState !== "live") throw new Error("Firestore ainda não está conectado");
    if (!confirmed && !window.confirm("Excluir a conta “" + bill.description + "”? O histórico de pagamentos será mantido.")) return;
    await deleteDoc(userDocument(uid, "bills", bill.id));
    showToast("Conta removida");
  };

  if (!authReady) return <StartupLoading />;
  if (!isFirebaseConfigured) return <ConnectionErrorScreen message="Confira as variáveis NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID e NEXT_PUBLIC_FIREBASE_APP_ID." />;
  if (!user) return <AuthScreenV2 error={authError} onSignIn={signInGoogle} />;
  const accountFirstName = user.displayName?.trim().split(/\s+/)[0];
  if (view !== "cofre" && !dataReady && !online) return <ConnectionErrorScreen message="Conecte-se uma vez para baixar os dados desta conta neste aparelho." />;
  if ((view !== "cofre" && !dataReady) || !interfaceAppearance.ready) return <StartupLoading firstName={accountFirstName} />;

  const userName = user.displayName || "Usuário PSYZON";
  const firstName = accountFirstName || "";
  const initials = userName.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  const floatingActive = floatingHost !== null;
  const photoOrders = synchronizedOrderPhotos(orders.filter(order => order.orderKind !== "collection"), notes, dtfOrders, visibleCustomers);
  const photoProductionOrders = productionOrders.map(order => photoOrders.find(item => item.id === order.id) ?? order);

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`} data-view={view} data-layout="premium" data-design={consoleTheme ? "ps5" : atelier ? "atelier" : "motion"}>
      {firebaseState==="live"&&<PhotoOptimization key={uid} uid={uid} orders={storedOrders} notes={notes} dtfOrders={dtfOrders}/>}
      <aside className="sidebar">
        <div className="sidebar-brand-row">
          <button className="brand" onClick={() => setView("inicio")} aria-label="Ir para o início">
            <Image className="brand-mark" src="/brand-mark.webp" alt="" width={34} height={34} priority />
            <span><b>PSYZON</b><small>GO</small></span>
          </button>
          <button className="sidebar-collapse-button" onClick={() => setSidebarCollapsed((current) => !current)} aria-label={sidebarCollapsed ? "Abrir menu lateral" : "Fechar menu lateral"} aria-expanded={!sidebarCollapsed}>{sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>
        </div>
        <nav>
          {navGroups.map((group) => <div className="nav-group" key={group.label}><small>{group.label}</small>{group.items.map((item) => <NavButton key={item.id} item={item} active={view === item.id || (["materiais", "afazeres", "reposicao", "costureiras"].includes(view) && item.id === "notas")} onClick={() => setView(item.id)} />)}</div>)}
        </nav>
        <div className={`sync-status ${firebaseState}`}><span /><b>{firebaseState === "live" ? "Firebase em tempo real" : firebaseState === "connecting" ? "Conectando…" : "Erro de sincronização"}</b></div>
        <button className="profile" onClick={() => setView("mais")}><span>{initials}</span><span><b>{userName}</b><small>{user.email}</small></span><ChevronRight size={15} /></button>
      </aside>

      <main className="main">
        <header className={`topbar ${noteViews.includes(view) ? "notes-topbar" : ""}`}>
          <button className="mobile-logo" onClick={() => setView("inicio")} aria-label="Ir para o início"><Image className="brand-mark" src="/brand-mark.webp" alt="" width={29} height={29} priority /><b>PSYZON</b></button>
          {noteViews.includes(view) ? <NotesNavigation view={view} navigate={setView} /> : <div className="search-wrap">
            <Search size={18} />
            <input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar em tudo…" aria-label="Buscar cliente, pedido ou produto" />
            <kbd>/</kbd>
            {!!searchResults.length && <div className="search-results">{searchResults.map((order) => <button key={order.id} onClick={() => { setView("producao"); setSearch(""); }}><span><b>{order.customer}</b><small>{order.product}</small></span><strong>{displayMoney(orderBalances.get(order.id) ?? 0)}<small>pendente</small></strong></button>)}</div>}
          </div>}
          <div className="top-actions">
            <button className={`floating-mode-action ${floatingActive ? "active" : ""}`} onClick={toggleFloatingMode} aria-label={floatingActive ? "Desativar modo flutuante" : "Ativar modo flutuante"} aria-pressed={floatingActive}><PictureInPicture2 size={18} /><span>{floatingActive ? "Flutuante ativo" : "Modo flutuante"}</span></button>
            <button className="values-privacy-action" onClick={() => requestPrivacy(!privateValues)} aria-haspopup="dialog" aria-label={privateValues ? "Mostrar totais a pagar e a receber" : "Ocultar totais a pagar e a receber"} title={privateValues ? "Mostrar totais a pagar e a receber" : "Ocultar totais a pagar e a receber"}>{privateValues ? <EyeOff size={19} /> : <Eye size={19} />}</button>
            <button className="desktop-action" onClick={() => setDark((value) => !value)} aria-label="Alternar tema">{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
            <button className="notification" onClick={() => setNotificationsOpen((value) => !value)} aria-label={`${notifications.length} notificações`} aria-expanded={notificationsOpen}><Bell size={19} />{!!notifications.length && <span>{notifications.length > 9 ? "9+" : notifications.length}</span>}</button>
            {notificationsOpen && <div className="notification-panel"><header><div><b>Notificações</b><small>{notifications.length ? notifications.length === 1 ? "1 pendência" : `${notifications.length} pendências` : "Tudo em dia por aqui"}</small></div><button onClick={() => setNotificationsOpen(false)} aria-label="Fechar notificações"><X size={16} /></button></header><div>{notifications.length ? notifications.map((item) => <button className="notification-item" key={item.id} onClick={() => openNotification(item)}><span className={item.tone}>{item.tone === "danger" ? <AlertTriangle size={15} /> : <Bell size={15} />}</span><span><b>{item.title}</b><small>{item.detail}</small></span><ChevronRight size={15} /></button>) : <div className="notification-empty"><Check size={20} /><b>Nenhuma pendência próxima</b><small>Veja aqui os avisos de pedidos, contas e compras.</small></div>}</div></div>}
          </div>
        </header>

        <section ref={contentRef} className={`content ${view === "notas" ? "notes-content" : ""}`}>
          {(!online || pendingLocalWrites) && <p className="offline-status" role="status">{online ? "Sincronizando alterações…" : pendingLocalWrites ? "Sem internet · alterações salvas neste aparelho" : "Sem internet · mostrando os dados deste aparelho"}</p>}
          {view === "financeiro" && financeQueue.length > 0 && <section className="offline-finance-queue panel" aria-label="Lançamentos pendentes">
            <h2>Lançamentos pendentes</h2>
            <ul>{financeQueue.map(intent => <li key={intent.id}>
              <div><b>{intent.label}</b><small>{intent.error || "Aguardando confirmação"}</small></div>
              <strong>{displayTotal(intent.amount)}</strong>
              {intent.error && <button type="button" className="secondary" onClick={() => {
                updateFinanceIntent(uid, intent);
                setFinanceQueue(readFinanceIntents(uid));
              }}>Remover da fila</button>}
            </li>)}</ul>
          </section>}
          {nextPayables && (atelier ? <AtelierDashboard
            name={firstName} today={calendarDate} orders={activeOrders}
            deliveredReceivables={productionOrders.filter(order => (order.status === "Entregue" || order.orderKind === "collection") && order.receivable > 0)}
            alerts={alerts} tasks={orderTasks}
            payable={payable} pending={pending} sewingTotal={sewingTotal} nextPayables={nextPayables} dtfAlertCount={dtfAlertCount}
            money={displayTotal} navigate={setView} create={setModal} openChecklist={order => void openProductionList(order)}
          /> : <Dashboard consoleHome={consoleTheme && <ConsoleHome navigate={setView} create={() => setModal("pedido")} orderCount={activeOrders.length} urgentCount={urgent.length} dtfCount={dtfOrders.length} customerCount={visibleCustomers.length} taskCount={tasks.filter(task => !task.completed).length} payable={displayTotal(payable)} receivable={displayTotal(pending)} />} alerts={alerts} orderTasks={orderTasks} today={calendarDate} sewingTotal={sewingTotal} userName={firstName} orders={activeOrders} deliveredReceivables={productionOrders.filter(order => (order.status === "Entregue" || order.orderKind === "collection") && order.receivable > 0)} pending={pending} payable={payable} nextPayables={nextPayables} debtorsCount={debtors.length} overdue={overdue} urgent={urgent} dtfAlertCount={dtfAlertCount} openDtfAlerts={() => { window.scrollTo({ top: 0, behavior: "instant" }); setNotificationsOpen(true); }} displayMoney={displayMoney} displayTotal={displayTotal} setModal={setModal} setView={setView} />)}
          {view === "producao" && <ProductionBoard receiveOrder={receiveOrder} confirmCosts={confirmOrderCosts} orderCosts={orderCosts} sewingCosts={sewingCosts} orderPayments={orderPayments} today={calendarDate} alerts={alerts} openAlert={alert => setView(alert.view, alert.id)} orderTasks={orderTasks} taskConnection={taskConnection} toggleTask={toggleTask} openTasks={() => setView("afazeres")} openChecklist={order => void openProductionList(order)} orders={photoProductionOrders} displayMoney={displayMoney} updateStatus={updateStatus} onCreate={() => setModal("pedido")} editOrder={setEditingOrder} deleteOrder={deleteOrder} />}
          {view === "dtf" && <DtfWorkspace key={JSON.stringify([uid, dtfCustomerId])} orders={dtfOrders} customers={visibleCustomers} productionOrders={photoOrders} notes={notes} customerId={dtfCustomerId} connection={dtfConnection} today={calendarDate} displayMoney={displayMoney} displayTotal={displayTotal} clearCustomer={() => setView("dtf")} onSave={saveDtf} onMove={moveDtf} onSeparate={separateDtf} onDelete={deleteDtf} onPrintChange={updateDtfPrints} openNote={id => setView("notas", id)} />}
          {(view === "notas" || view === "materiais") && <NotesWorkspace pendingNoteIds={pendingNoteIds} online={online} expenses={transactions} reviewPurchase={reviewPurchaseCost} key={JSON.stringify([uid, noteId])} uid={uid} initialNoteId={noteId} notes={notes.filter(note => note.id !== sewingNoteId && !note.id.startsWith(restockPrefix))} orders={photoOrders} customers={visibleCustomers} materialsOpen={view === "materiais"} openMaterials={() => setView("materiais")} openTasks={() => setView("afazeres")} openNote={id => setView("notas", id)} onCompleteMaterials={(id, ids, purchase) => updateMaterialPurchase(id, ids, purchase ? "complete" : "reopen", undefined, purchase)} />}
          {view === "afazeres" && <TasksWorkspace key={uid} customers={customers} tasks={tasks} connection={taskConnection} today={historyDate(Date.now())} back={() => setView("notas")} onSave={saveTask} onToggle={toggleTask} onDelete={deleteTask} />}
          {view === "reposicao" && <RestockWorkspace key={uid} items={stockItems} connection={firebaseState === "live" ? "live" : firebaseState === "error" ? "error" : "connecting"} today={calendarDate} displayMoney={displayMoney} openFinance={() => setView("financeiro")} onSave={saveRestock} onToggle={(id, completed) => updateRestock(id, { type: "toggle", completed })} onDelete={id => updateRestock(id, { type: "remove" })} />}
          {view === "clientes" && <CustomersWorkspace customers={visibleCustomers} displayMoney={displayMoney} onCreate={() => setModal("cliente")} onSave={saveCustomerValues} onDelete={deleteCustomer} dtfCount={customer => dtfLinks.filter(items => items.some(item => dtfForCustomer(item, customer))).length} openDtf={id => setView("dtf", id)} />}
          {view === "costureiras" && <SewingWorkspace orders={orders} ledger={sewingLedger} save={saveSewing} money={displayMoney} />}

          <VaultWorkspace key={`vault-${uid}`} uid={uid} active={view === "cofre"} />
          {view === "ai" && <PSYZONAI getIdToken={getAiToken} onNavigate={target => setView(target === "pessoal" ? "financeiro" : target)} />}
          {view === "financeiro" && <FinanceWorkspace today={calendarDate} restock={[...stockPayables,...sewingPayables,...materialPayables]} openRestock={bill => setView(bill?.category === "Costura" ? "costureiras" : bill?.category === "Materiais dos pedidos" ? "materiais" : "reposicao")} bills={bills} transactions={transactions} customers={balances} currentMonth={calendarDate.slice(0, 7)} displayMoney={displayMoney} displayTotal={displayTotal} onSaveBill={saveBill} onSettleBill={payBill} onUndoPayment={undoBillPayment} onDeleteBill={deleteBill} onReceive={receiveCustomer} onRefund={customer => receiveCustomer(customer,true)} />}
          {view === "financeiro" && <CollectionAgenda orders={productionOrders} today={calendarDate} money={displayTotal} charged={markCharged} edit={setEditingOrder} />}
          {view === "historico" && <MonthlyClosingWorkspace uid={uid} today={calendarDate} data={{ orders, notes, customers, transactions, bills }} save={saveMonthlyClosing} money={displayMoney} />}
          {view === "historico" && <HistoryWorkspace
            key={uid} today={historyDate(Date.now())} connection={historyConnection}
            rows={historyRows(orders, bills, transactions, historyEntries, calendarDate.slice(0, 7))}
            pendingKg={pendingFabric(notes)} undatedOrders={orders.filter(order => !historyDate(order.createdAt)).length}
            legacy={historyConnection === "live" ? legacyFabricPurchases(notes, historyEntries) : []}
            displayMoney={displayMoney} displayTotal={displayTotal} onSave={saveHistory} onDelete={deleteHistory}
            onDatePurchase={(id, ids, date) => updateMaterialPurchase(id, ids, "date", date)}
            openFinance={() => setView("financeiro")} openMaterials={() => setView("materiais")}
          />}


          {view === "mais" && <><MoreView interfaceAppearance={interfaceAppearance} firebaseState={firebaseState} dark={dark} setDark={setDark} privateValues={privateValues} requestPrivacy={requestPrivacy} uiSize={uiSize} setUiSize={setUiSize} notificationsEnabled={notificationsEnabled} setNotificationsEnabled={changeNotifications} notificationBusy={notificationBusy} webPushReady={!!webPushSetup} webPushMessage={webPushMessage} testNotifications={testNotifications} user={user} onSignOut={signOutGoogle} onReset={resetAllData} resetting={resetting} /><section className="panel settings-card"><div className="settings-icon"><Settings size={20} /></div><h3>Conexões de IA</h3><a className="secondary" href="/mcp/connect">Gerenciar acesso ao Psyzon GO</a></section><BackupSettings key={uid} user={user} /><InterfaceSoundSettings {...interfaceSounds} consoleTheme={consoleTheme} /><PaymentFeedbackSettings key={uid} uid={uid} /></>}
        </section>
      </main>

      {view !== "ai" && <button type="button" className="ai-floating-button psyzon-ai-launch" aria-label="Abrir Psyzon AI" aria-haspopup="dialog" onClick={() => setAiPanelOpen(true)}><span><Sparkles size={20} /></span><span><b>Psyzon AI</b></span></button>}
      <dialog ref={aiPanelRef} className="ai-floating-panel psyzon-ai-dock" aria-label="Psyzon AI" onClose={() => setAiPanelOpen(false)} onClick={event => { if (event.target === event.currentTarget) setAiPanelOpen(false); }}>
        {aiPanelOpen && <PSYZONAI getIdToken={getAiToken} mode="panel" onClose={() => setAiPanelOpen(false)} onOpenFull={() => { setAiPanelOpen(false); setView("ai"); }} onNavigate={target => { setAiPanelOpen(false); setView(target === "pessoal" ? "financeiro" : target); }} />}
      </dialog>


      <MobileNavigation view={view} navigate={setView} /><SiteTypewriter page={view} />
      {productionList && <ProductionChecklistWindow customer={productionList.order.customer} close={() => setProductionList(null)}>
        {notes.some(note => note.id === productionList.noteId) ? <NotesWorkspace pendingNoteIds={pendingNoteIds} online={online} expenses={transactions} reviewPurchase={reviewPurchaseCost} key={`${uid}-${productionList.noteId}`} productionOnly uid={uid} initialNoteId={productionList.noteId} notes={notes.filter(note => note.id === productionList.noteId)} orders={photoOrders} customers={visibleCustomers} materialsOpen={false} openMaterials={() => {}} openTasks={() => {}} openNote={() => {}} onCompleteMaterials={(id, ids, purchase) => updateMaterialPurchase(id, ids, purchase ? "complete" : "reopen", undefined, purchase)} /> : <p role="status">Carregando lista vinculada…</p>}
      </ProductionChecklistWindow>}
      {floatingHost && <FloatingTasks key={"floating-" + uid} host={floatingHost} uid={uid} customers={customers} tasks={tasks} connection={taskConnection} dark={dark} onToggle={toggleTask} openTasks={() => { setView("afazeres"); window.focus(); }} />}

      {modal && <CreateModalV2 customers={visibleCustomers} kind={modal} setKind={setModal} close={() => setModal(null)} onSubmit={submitCreate} />}
      {editingOrder && <OrderEditModal busy={savingOrder} order={editingOrder} close={() => {if(!savingOrderRef.current)setEditingOrder(null);}} onSubmit={(event) => {event.preventDefault();if(savingOrderRef.current)return;savingOrderRef.current=true;setSavingOrder(true);void saveOrder(event).catch((error:unknown)=>showToast(error instanceof Error && !error.name.startsWith("Firebase")?error.message:"Não foi possível salvar o pedido. Confira os dados e tente novamente.")).finally(()=>{savingOrderRef.current=false;setSavingOrder(false);});}} />}



      {privacyTarget !== null && <ValuesPrivacyDialog hide={privacyTarget} getToken={() => user.getIdToken()} close={closePrivacy} confirm={confirmPrivacy} />}
      <PaymentFeedback key={"payment-feedback-" + uid} uid={uid} /><BackupRecoveryGuard key={"backup-guard-" + uid} uid={uid} />
      {toast && <div className="toast"><Check size={17} />{toast}</div>}
    </div>
  );
}


function ConnectionErrorScreen({ message }: { message: string }) {
  return <main className="auth-screen auth-screen-v2"><section className="auth-shell"><div className="auth-showcase"><div className="auth-logo"><img src="/brand-mark.webp" width="54" height="54" alt="PSYZON GO" /><span><b>PSYZON</b><small>GO</small></span></div><div className="auth-message"><span className="auth-kicker">GESTÃO QUE ACOMPANHA SUA PRODUÇÃO</span><h1>Controle a empresa.<br />Sem perder o ritmo.</h1><p>Pedidos, clientes, produção e financeiro trabalhando juntos em uma visão simples.</p></div><div className="auth-benefits"><span><Check size={15} /><b>Dados centralizados</b></span><span><Check size={15} /><b>Sincronização em tempo real</b></span><span><Check size={15} /><b>Custos e prazos sob controle</b></span></div></div><div className="auth-access"><div><span className="auth-kicker">CONFIGURAÇÃO DO FIRESTORE</span><h2>Não foi possível abrir os dados.</h2><p>{message}</p></div><button className="google-button" onClick={() => window.location.reload()}><RotateCcw size={17} /><b>Tentar novamente</b></button><div className="auth-security"><span><span /></span><div><b>Cloud Firestore</b><small>O login Google foi removido nesta etapa.</small></div></div><small className="auth-version">PSYZON COMPANY · OPERAÇÃO EM TEMPO REAL</small></div></section></main>;
}

function AuthScreenV2({ error, onSignIn }: { error: string; onSignIn: () => void }) {
  return <main className="auth-screen auth-screen-v2"><section className="auth-shell"><div className="auth-showcase"><div className="auth-logo"><img src="/brand-mark.webp" width="54" height="54" alt="PSYZON GO" /><span><b>PSYZON</b><small>GO</small></span></div><div className="auth-message"><span className="auth-kicker">GESTÃO QUE ACOMPANHA SUA PRODUÇÃO</span><h1>Controle a empresa.<br />Sem perder o ritmo.</h1><p>Pedidos, clientes, produção e financeiro trabalhando juntos em uma visão simples.</p></div><div className="auth-benefits"><span><Check size={15} /><b>Dados privados por conta</b></span><span><Check size={15} /><b>Sincronização em tempo real</b></span><span><Check size={15} /><b>Custos e prazos sob controle</b></span></div></div><div className="auth-access"><div><span className="auth-kicker">ACESSO SEGURO</span><h2>Bem-vindo ao seu centro de operação.</h2><p>Entre com sua conta Google para acessar seus dados no Firestore.</p></div><button className="google-button" onClick={onSignIn}><span>G</span><b>Continuar com Google</b><ChevronRight size={17} /></button>{error && <p className="auth-error" role="alert">{error}</p>}<div className="auth-security"><span><span /></span><div><b>Conexão protegida</b><small>Seus dados ficam vinculados somente à sua conta.</small></div></div><small className="auth-version">PSYZON COMPANY · OPERAÇÃO EM TEMPO REAL</small></div></section></main>;
}


function NavButton({ item, active, onClick }: { item: (typeof navItems)[number]; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return <button className={active ? "active" : ""} aria-current={active ? "page" : undefined} onClick={onClick} title={item.label} aria-label={item.label}><Icon size={20} /><span>{item.label}</span></button>;
}

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function StartupLoading({ firstName }: { firstName?: string }) {
  return <main className="loading-state" role="status" aria-label="Carregando Psyzon GO">
    <div className="loading-brand">
      <Image src="/brand-mark.webp" alt="Psyzon GO" width={72} height={72} priority />
      <h1>{firstName ? `Boas-vindas, ${firstName}!` : "Boas-vindas ao Psyzon GO"}</h1>
      <div className="loading-track" aria-hidden="true"><span /></div>
    </div>
  </main>;
}

function Dashboard({ consoleHome, alerts, orderTasks, today, sewingTotal, userName, orders, deliveredReceivables, pending, payable, nextPayables, debtorsCount, overdue, urgent, dtfAlertCount, openDtfAlerts, displayMoney, displayTotal, setModal, setView }: any) {
  const byDeadline = (a: Order, b: Order) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
  const priorityOrders = [
    ...orders.filter((order: Order) => order.status !== "Orçamento").sort(byDeadline),
    ...[...deliveredReceivables].sort(byDeadline),
  ].slice(0, 3);
  const date = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long" }).format(new Date());
  return <>
    {consoleHome || <div className="page-heading">
      <div><span className="eyebrow">VISÃO DE HOJE</span><div className="greeting-row"><TypedHeading>{userName ? `Bom dia, ${userName}.` : "Bom dia."}</TypedHeading><button className="notes-entry-button" onClick={() => setView("notas")}><NotebookPen size={16} /> Bloco de notas</button></div><p>{date.charAt(0).toUpperCase() + date.slice(1)} · Tudo sob controle.</p></div>
      <button className="primary" onClick={() => setModal("pedido")}><Plus size={18} /> Novo pedido <kbd>N</kbd></button>
    </div>
    }
    {dtfAlertCount > 0 && <button type="button" className="dashboard-dtf-alert" onClick={openDtfAlerts}><AlertTriangle size={18} /><span><b>DTF a pedir</b><small>{dtfAlertCount} {dtfAlertCount === 1 ? "pedido próximo do prazo ou atrasado" : "pedidos próximos do prazo ou atrasados"}</small></span><ChevronRight size={17} /></button>}
    <div className="metric-grid sewing-metrics">
      <Metric icon={WalletCards} label="A pagar" value={<CountUp value={payable} format={displayTotal} />} detail={<span>Contas pendentes</span>} onClick={() => setView("financeiro")} />
      <Metric icon={CircleDollarSign} label="A receber" value={<CountUp value={pending} format={displayTotal} />} detail={<span className="metric-detail-stack"><span>{debtorsCount} {debtorsCount === 1 ? "cliente pendente" : "clientes pendentes"}</span><span className="next-payables"><span>A pagar em {nextPayables.label}</span><b><CountUp value={nextPayables.total} format={displayTotal} /></b></span></span>} onClick={() => setView("financeiro")} />
      <Metric icon={Boxes} label="Produção" value={<><CountUp value={orders.length} /> {orders.length === 1 ? "pedido" : "pedidos"}</>} detail={<><span>{urgent.length} {urgent.length === 1 ? "entrega próxima" : "entregas próximas"}</span>{overdue.length > 0 && <b className="negative">{overdue.length} atrasado</b>}</>} onClick={() => setView("producao")} />
      <Metric icon={Spool} label="Costureiras · A pagar" value={<CountUp value={sewingTotal} format={displayTotal} />} detail={<span>Saldo e descontos</span>} onClick={() => setView("costureiras")} />
    </div>

    <div className="dashboard-grid">
      <div className="main-column">
        {overdue.length > 0 && <section className="attention-card"><div className="section-title"><div><span className="alert-dot" /><h2>Precisa da sua atenção</h2></div><span>{overdue.length + debtorsCount} pendências</span></div>{overdue.slice(0, 1).map((order: Order) => <button key={order.id} onClick={() => setView("producao")}><span className="attention-icon"><Clock3 size={18} /></span><span><b>Pedido de {order.customer} está atrasado</b><small>{order.customer} · {order.product}</small></span><strong>{dueLabel(order.dueDate, order.status)}</strong><ChevronRight size={17} /></button>)}</section>}
        <section className="panel">
          <div className="section-title"><div><h2>Hoje</h2><span className="count">{priorityOrders.length}</span></div><button onClick={() => setView("producao")}>Ver produção <ChevronRight size={16} /></button></div>
          <div className="today-list">{priorityOrders.map((order: Order) => {
            const items = (alerts as Map<string, OrderAlert[]>).get(order.id) ?? [];
            const action = nextOrderAction(order, items, (orderTasks as ReadonlyMap<string, Task[]>).get(order.id) ?? []);
            const urgent = urgentOrder(order,today);
            return <div className="today-row" data-urgent={urgent} key={order.id}>
              <div><b>{order.customer}</b><small>{order.product}{order.orderKind !== "collection" && ` · ${order.quantity} un.`}</small>
                {action && <div className="today-alerts"><button type="button" title={"detail" in action ? action.detail : undefined} onClick={() => setView(action.view, "id" in action ? action.id : undefined)}>{action.title}{"pending" in action && " · " + displayTotal(action.pending)} <ChevronRight size={13} aria-hidden="true" /></button></div>}
              </div>
              <span className={`due ${urgent ? "danger" : dueTone(order.dueDate,order.status)}`}>{order.orderKind === "collection" ? "Só cobrança" : dueLabel(order.dueDate,order.status)}</span>
            </div>;
          })}{!priorityOrders.length && <p className="finance-empty">Nenhuma próxima ação.</p>}</div>
        </section>
        <section className="panel"><div className="section-title"><div><h2>Próximas entregas</h2></div><button onClick={() => setView("producao")}>Ver todas <ChevronRight size={16} /></button></div><div className="delivery-list">{[...orders].sort((a: Order,b: Order)=>(a.dueDate||"9999").localeCompare(b.dueDate||"9999")).slice(0, 4).map((order: Order) => <div className="delivery-row" data-urgent={urgentOrder(order,today)} key={order.id}><div className="avatar">{order.customer.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div className="delivery-customer"><b>{order.customer}</b><small>{order.quantity} {order.product.toLowerCase()}</small></div><div className="delivery-date"><small>PRAZO</small><b>{new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${order.dueDate}T00:00:00`))}</b></div><div className="progress-cell"><ProgressBar value={statusProgress[order.status]} label={`Produção de ${order.customer}`} /><small>{order.status} · <CountUp value={statusProgress[order.status]} />%</small></div><div className="pending-cell"><small>PENDENTE</small><b>{displayMoney(order.receivable ?? Math.max(0, order.total - order.paid))}</b></div><ChevronRight size={17} /></div>)}</div></section>
      </div>
      <aside className="side-column">
        <section className="panel quick-panel"><div className="section-title"><h2>Ações rápidas</h2></div><button onClick={() => setModal("pedido")}><Boxes size={18} /><span><b>Novo pedido</b><small>Produção e prazo</small></span><Plus size={17} /></button><button onClick={() => setModal("cliente")}><UsersRound size={18} /><span><b>Novo cliente</b><small>Cadastro essencial</small></span><Plus size={17} /></button><button onClick={() => setView("financeiro")}><WalletCards size={18} /><span><b>Contas a pagar e receber</b><small>Despesas mensais</small></span><ChevronRight size={17} /></button></section>

      </aside>
    </div>
  </>;
}

function Metric({ icon: Icon, label, value, detail, onClick }: any) {
  const Tag = onClick ? "button" : "div";
  return <Tag className="metric-card" onClick={onClick}><div className="metric-top"><span><Icon size={19} /></span><small>{label}</small>{onClick && <ChevronRight size={16} />}</div><strong>{value}</strong><div className="metric-detail">{detail}</div></Tag>;
}

function MoreView({ interfaceAppearance, firebaseState, dark, setDark, privateValues, requestPrivacy, uiSize, setUiSize, notificationsEnabled, setNotificationsEnabled, notificationBusy, webPushReady, webPushMessage, testNotifications, user, onSignOut, onReset, resetting }: any) {
  const sizes: { value: UISize; label: string; hint: string }[] = [
    { value: "compact", label: "Pequena", hint: "90%" },
    { value: "comfortable", label: "Normal", hint: "100%" },
    { value: "large", label: "Grande", hint: "114%" },
    { value: "extra-large", label: "Muito grande", hint: "128%" },
  ];
  return <><div className="page-heading compact"><div><span className="eyebrow">PREFERÊNCIAS</span><h1>Configurações</h1></div></div><AppearanceSettings {...interfaceAppearance} /><div className="settings-grid"><section className="panel settings-card"><div className="settings-icon"><Settings size={20} /></div><div><h3>Aparência e privacidade</h3></div><label><span><b>Tema escuro</b><small>Mais confortável à noite</small></span><input type="checkbox" checked={dark} onChange={(event) => setDark(event.target.checked)} /></label><label><span><b>Ocultar totais financeiros</b><small>Somente A pagar e A receber</small></span><input type="checkbox" checked={privateValues} onChange={(event) => requestPrivacy(event.target.checked)} /></label><div className="interface-size"><span><b>Tamanho das letras</b><small>Escolha um tamanho confortável para ler sem forçar a vista</small></span><div>{sizes.map((size) => <button key={size.value} type="button" aria-pressed={uiSize === size.value} className={uiSize === size.value ? "active" : ""} onClick={() => setUiSize(size.value)}><b>{size.label}</b><small>{size.hint}</small></button>)}</div></div></section><section className="panel settings-card"><div className="settings-icon"><Bell size={20} /></div><div><h3>Alertas importantes</h3></div><label><span><b>Notificações do sistema</b><small>{Capacitor.isNativePlatform() ? "Lembretes às 08:00, 14:00 e 19:00" : "Aviso diário de pendências a partir das 08:00, mesmo com o site fechado"}</small></span><input type="checkbox" checked={notificationsEnabled} disabled={notificationBusy || (!Capacitor.isNativePlatform() && !webPushReady)} onChange={(event) => setNotificationsEnabled(event.target.checked)} /></label>{!Capacitor.isNativePlatform() && <>{webPushMessage && <div className="settings-note" role="status"><AlertTriangle size={16} /><span>{webPushMessage}</span></div>}{notificationsEnabled && <button className="secondary" type="button" disabled={notificationBusy} onClick={testNotifications}><Bell size={16} /> Enviar teste neste dispositivo</button>}</>}</section><section className="panel settings-card settings-data"><div className="settings-icon"><BriefcaseBusiness size={20} /></div><div><h3>Dados e sincronização</h3></div><div className={`connection-box ${firebaseState}`}><span /><div><b>{firebaseState === "live" ? "Firestore conectado" : firebaseState === "error" ? "Falha na sincronização" : "Conectando ao Firestore"}</b><small>{firebaseState === "live" ? "Alterações sincronizadas em tempo real" : "Verificando a conexão com os dados"}</small></div></div><div className="account-row"><span><b>{user.displayName || "Conta Google"}</b><small>{user.email}</small></span><button className="secondary" onClick={onSignOut}><LogOut size={16} /> Sair</button></div><div className="danger-zone"><div><b>Resetar todos os dados</b><small>Apaga pedidos, clientes, contas e movimentações desta conta.</small></div><button className="danger-button" onClick={onReset} disabled={resetting}><RotateCcw size={16} /> {resetting ? "Apagando…" : "Resetar tudo"}</button></div></section></div></>;
}

function OrderDtfField({ value = "none" }: { value?: OrderDtfStatus }) {
  return <label className="full">DTF<select name="dtfStatus" aria-label="DTF" defaultValue={value}>{Object.entries(orderDtfStatus).map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select></label>;
}

function CreateModalV2({ customers, kind, setKind, close, onSubmit }: { customers: Customer[]; kind: CreateKind; setKind: (kind: CreateKind) => void; close: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void> }) {
  const [photoBusy, setPhotoBusy] = useState(false);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const dismiss = () => { if (!saving.current) close(); };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await onSubmit(event);
    } finally { saving.current = false; setBusy(false); }
  };
  const [orderKind, setOrderKind] = useState<SpecialOrderKind>();
  const special = kind === "pedido" ? orderKind : undefined;
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && dismiss()}><aside className="modal" role="dialog" aria-modal="true" aria-busy={busy} aria-labelledby="create-title"><header><h2 id="create-title">{kind === "orcamento" ? "Novo orçamento" : kind === "pedido" ? "Novo pedido" : "Novo cliente"}</h2><button onClick={dismiss} disabled={busy} aria-label="Fechar"><X size={20} /></button></header><div className="create-tabs"><button className={kind === "pedido" ? "active" : ""} disabled={busy} onClick={() => setKind("pedido")}>Pedido</button><button className={kind === "orcamento" ? "active" : ""} disabled={busy} onClick={() => setKind("orcamento")}>Orçamento</button><button className={kind === "cliente" ? "active" : ""} disabled={busy} onClick={() => setKind("cliente")}>Cliente</button></div><form key={kind} onSubmit={submit} aria-busy={busy}>{kind !== "cliente" ? <><label className="full">Cliente<input name="customer" required autoFocus maxLength={120} list="order-customers" /></label><datalist id="order-customers">{customers.map(customer => <option key={customer.id} value={customer.name} />)}</datalist><label className="full">WhatsApp<input name="phone" inputMode="tel" maxLength={40} /></label>{kind === "pedido" && <OrderKindPicker kind={special} change={setOrderKind} />}
  {special ? <><input type="hidden" name="orderKind" value={special} /><SpecialOrderFields key={special} kind={special} defaultDeadline={isoOffset(7)} /></> : <>
  <label className="full">Produto<input name="product" required maxLength={160} /></label><OrderPricingFields /><div className="form-row"><label>Prazo<input name="dueDate" type="date" defaultValue={isoOffset(7)} required /></label>{kind !== "orcamento" && <label>Valor recebido<input name="paid" type="number" min="0" step="0.01" defaultValue="0" /></label>}</div><OrderDtfField /></>}{special !== "collection" && <OrderPhotoField onBusyChange={setPhotoBusy} />}<label className="full">Observação<textarea name="notes" rows={3} /></label></> : <><label className="full">Nome<input name="name" required autoFocus maxLength={120} /></label><label className="full">WhatsApp<input name="phone" inputMode="tel" maxLength={40} /></label><label className="full">Empresa (opcional)<input name="company" maxLength={160} /></label></>}<footer><button type="button" className="secondary" onClick={dismiss} disabled={busy}>Cancelar</button><button type="submit" className="primary" disabled={photoBusy || busy}><Check size={17} /> {busy ? "Salvando…" : "Salvar"}</button></footer></form></aside></div>;
}

function OrderEditModal({ order, close, onSubmit, busy=false }: { busy?: boolean; order: Order; close: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const [photoBusy, setPhotoBusy] = useState(false);
  const [addingPayment, setAddingPayment] = useState(false);
  const special = order.orderKind;
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}><aside className="modal edit-order-modal"><header><div><span className="eyebrow">CORRIGIR PEDIDO</span><h2>Editar pedido</h2>{special && <small>{specialOrderLabels[special]}</small>}</div><button onClick={close} aria-label="Fechar"><X size={20} /></button></header><form onSubmit={onSubmit} aria-busy={busy}><label className="full">Cliente<input name="customer" required autoFocus defaultValue={order.customer} /></label><label className="full">WhatsApp<input name="phone" inputMode="tel" defaultValue={order.phone ?? ""} /></label>{special ? <SpecialOrderFields kind={special} order={order} /> : <><label className="full">Produto<input name="product" required defaultValue={order.product} /></label><OrderPricingFields order={order} editChecklist /><div className="form-row"><label>Prazo<input name="dueDate" type="date" required defaultValue={order.dueDate} /></label><label>Valor recebido<input name="paid" type="number" min="0" step="0.01" defaultValue={order.paid} /></label></div></>}{order.status !== "Orçamento" && <div className="full">{addingPayment ? <label>Novo pagamento<input name="partialPayment" type="number" min="0.01" step="0.01" required autoFocus /></label> : <button type="button" className="secondary" onClick={() => setAddingPayment(true)}><Plus size={16} /> Adicionar pagamento</button>}</div>}{special !== "collection" && <label className="full">Status<select name="status" defaultValue={order.status}>{orderStages(order).map((status) => <option key={status}>{status}</option>)}</select></label>}{!special && order.status !== "Orçamento" && <label className="full">Data combinada para pagamento<input name="paymentDueDate" type="date" defaultValue={order.paymentDueDate ?? ""} /></label>}{!special && <OrderDtfField value={order.dtfStatus} />}{!special && order.status !== "Orçamento" && <div className="form-row"><label>Custo de DTF (R$)<input name="dtfCost" type="number" min="0" max="100000000" step="0.01" defaultValue={order.dtfCost ?? ""} /></label><label>Outros custos avulsos (R$)<input name="otherCost" type="number" min="0" max="100000000" step="0.01" defaultValue={order.otherCost ?? ""} /></label></div>}{special !== "collection" && <OrderPhotoField initialValue={order.photoData} onBusyChange={setPhotoBusy} />}<label className="full">Observação<textarea name="notes" rows={3} defaultValue={order.notes ?? ""} /></label><footer><button type="button" className="secondary" onClick={close}>Cancelar</button><button type="submit" className="primary" disabled={photoBusy||busy}><Check size={17} /> {busy?"Salvando…":"Salvar alterações"}</button></footer></form></aside></div>;
}
