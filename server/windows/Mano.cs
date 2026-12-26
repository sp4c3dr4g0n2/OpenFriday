// La mano di OpenFryday su Windows: monitor, finestre, mouse, tastiera, appunti, volume, scorciatoie, pulsanti dei programmi e suono.
// Riceve una richiesta JSON per riga e risponde con una riga. Non apre porte e non si collega a niente: parla solo con il motore che l'ha avviata, e si chiude con lui.
// Si compila con csc.exe, che fa parte di Windows (per questo il linguaggio è C# 5).
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;
using System.Windows.Forms;

static class Mano {
  static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 64 << 20, RecursionLimit = 200 };
  static readonly Stream Uscita = Console.OpenStandardOutput();
  static readonly object Chiave = new object();
  static Finestrella ui;

  class Dati : Dictionary<string, object> { public Dati Con(string k, object v) { this[k] = v; return this; } }
  static void Scrivi(object o) { byte[] b = Encoding.UTF8.GetBytes(Json.Serialize(o) + "\n"); lock (Chiave) { try { Uscita.Write(b, 0, b.Length); Uscita.Flush(); } catch { Environment.Exit(0); } } }
  static void Evento(string nome, object dato) { Scrivi(new Dati().Con("evento", nome).Con("dato", dato)); }
  static int N(IDictionary<string, object> d, string k, int m) { object v; return d.TryGetValue(k, out v) && v != null ? Convert.ToInt32(v) : m; }
  static string S(IDictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) && v != null ? Convert.ToString(v) : null; }
  static bool B(IDictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) && v is bool && (bool)v; }
  static bool Ha(IDictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) && v != null; }

  [STAThread] static int Main(string[] a) {
    try { SetProcessDpiAwarenessContext((IntPtr)(-4)); } catch { try { SetProcessDPIAware(); } catch { } }
    if (a.Length > 0 && a[0] == "suono") return Suono.Registra(a[1] == "pc", int.Parse(a[2]), int.Parse(a[3]), Uscita);
    Console.InputEncoding = new UTF8Encoding(false);
    var pronta = new ManualResetEvent(false);
    var t = new Thread(delegate() { ui = new Finestrella(); ShowWindow(ui.Handle, 0); pronta.Set(); Application.Run(); }); t.SetApartmentState(ApartmentState.STA); t.IsBackground = true; t.Start(); pronta.WaitOne();
    var g = new Thread(Sentinella); g.IsBackground = true; g.Start();
    Scrivi(new Dati().Con("evento", "pronta"));
    var lettore = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); string r;
    while ((r = lettore.ReadLine()) != null) {
      if (r.Length == 0) continue; IDictionary<string, object> d;
      try { d = (IDictionary<string, object>)Json.DeserializeObject(r); } catch { continue; }
      // Mouse, tastiera e finestre in ordine; il resto può durare e va per conto suo.
      switch (S(d, "fai")) {
        case "foto": case "immagine": case "leggi": case "premi": case "scrivi": case "processi": case "cestina": case "volume": case "finestre": { var x = d; ThreadPool.QueueUserWorkItem(delegate { Rispondi(x); }); break; }
        default: Rispondi(d); break;
      }
    }
    try { ui.Invoke((MethodInvoker)delegate { ui.Libera(); Application.ExitThread(); }); } catch { }
    return 0;
  }
  static void Rispondi(IDictionary<string, object> d) {
    object id; d.TryGetValue("id", out id);
    try { Scrivi(new Dati().Con("id", id).Con("r", Fai(d))); }
    catch (Exception e) { while (e.InnerException != null) e = e.InnerException; Scrivi(new Dati().Con("id", id).Con("errore", e.Message)); }
  }
  static object Fai(IDictionary<string, object> d) {
    switch (S(d, "fai")) {
      case "monitor": return Monitor();
      case "finestre": return new Dati().Con("monitor", Monitor()).Con("finestre", Finestre()).Con("cursore", Cursore());
      case "cursore": return Cursore();
      case "sposta": foreach (object o in (IEnumerable)d["lista"]) Sposta((IDictionary<string, object>)o); return true;
      case "punta": Punta(N(d, "x", 0), N(d, "y", 0)); return true;
      case "tasto": Pulsante(N(d, "b", 0), B(d, "giu")); return true;
      case "rotella": Rotella(N(d, "passi", 0)); return true;
      case "chiave": Chiavetta(N(d, "vk", 0), S(d, "car"), B(d, "giu")); return true;
      case "foto": return Foto(N(d, "x", 0), N(d, "y", 0), N(d, "w", 1), N(d, "h", 1), N(d, "largh", 1600), N(d, "q", 82));
      case "immagine": return Immagine(d);
      case "appunti": { string t = S(d, "testo"); return ui.Invoke((Func<string>)delegate { return Appunti(t); }); }
      case "selezione": return Selezione();
      case "cestina": Cestina(S(d, "percorso")); return true;
      case "avviso": ui.BeginInvoke((MethodInvoker)delegate { ui.Avvisa(S(d, "titolo"), S(d, "testo")); }); return true;
      case "scritta": ui.BeginInvoke((MethodInvoker)delegate { ui.Mostra(S(d, "testo")); }); return true;
      case "volume": return Audio.Volume(d);
      case "blocca": if (!LockWorkStation()) throw new Exception("LockWorkStation"); return true;
      case "tasti": return ui.Invoke((Func<object>)delegate { return ui.Registra((IEnumerable)d["lista"]); });
      case "sorveglia": guardaFinestre = B(d, "finestre"); passo = N(d, "cursore", 0); return true;
      case "leggi": return Pulsanti.Leggi(d);
      case "premi": return Pulsanti.Premi(N(d, "k", -1));
      case "scrivi": return Pulsanti.Scrivi(N(d, "k", -1), S(d, "testo"));
      case "processi": return Processi();
      case "rete": return Rete();
    }
    throw new Exception("?");
  }

  /* ---------- monitor e finestre ---------- */
  static string Nome(Screen s) { return s.DeviceName.Replace("\\\\.\\", ""); }
  static object Monitor() { var l = new List<object>(); foreach (Screen s in Screen.AllScreens) l.Add(new Dati().Con("nome", Nome(s)).Con("x", s.Bounds.X).Con("y", s.Bounds.Y).Con("w", s.Bounds.Width).Con("h", s.Bounds.Height).Con("ax", s.WorkingArea.X).Con("ay", s.WorkingArea.Y).Con("aw", s.WorkingArea.Width).Con("ah", s.WorkingArea.Height).Con("principale", s.Primary)); return l; }
  static object Cursore() { PUNTO p; GetCursorPos(out p); return new[] { p.X, p.Y }; }
  static RETT Bordi(IntPtr h) { RETT r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) GetWindowRect(h, out r); return r; }
  static readonly HashSet<string> Scena = new HashSet<string> { "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "Windows.UI.Core.CoreWindow", "XamlExplorerHostIslandWindow", "NotifyIconOverflowWindow", "TopLevelWindowForOverflowXamlIsland" };
  static readonly Dictionary<uint, string> nomi = new Dictionary<uint, string>();
  static string Programma(uint pid) {
    lock (nomi) { string n; if (nomi.TryGetValue(pid, out n)) return n; } string r = "";
    IntPtr p = OpenProcess(0x1000, false, pid); if (p != IntPtr.Zero) { var b = new StringBuilder(1024); int k = b.Capacity; if (QueryFullProcessImageName(p, 0, b, ref k)) r = Path.GetFileNameWithoutExtension(b.ToString()); CloseHandle(p); }
    lock (nomi) { if (nomi.Count > 2000) nomi.Clear(); nomi[pid] = r; } return r;
  }
  static bool Vista(IntPtr h) { if (!IsWindowVisible(h)) return false; int v; return DwmGetWindowAttributeInt(h, 14, out v, 4) != 0 || v == 0; }
  static string Classe(IntPtr h) { var b = new StringBuilder(256); GetClassName(h, b, 256); return b.ToString(); }
  static List<object> Finestre() {
    var l = new List<object>(); IntPtr davanti = GetForegroundWindow();
    EnumWindows(delegate(IntPtr h, IntPtr _) {
      if (!Vista(h)) return true; string c = Classe(h); if (Scena.Contains(c)) return true;
      var t = new StringBuilder(512); GetWindowText(h, t, 512); long st = GetWindowLongPtr(h, -16).ToInt64(), es = GetWindowLongPtr(h, -20).ToInt64(); IntPtr padrone = GetWindow(h, 4);
      bool menu = c == "#32768", titolo = (st & 0x00C00000) == 0x00C00000, app = (es & 0x40000) != 0, arnese = (es & 0x80) != 0, dialogo = c == "#32770" || padrone != IntPtr.Zero && titolo, tendina = menu || !titolo && !app && (padrone != IntPtr.Zero || t.Length == 0) && (st & 0x80000000L) != 0;
      if (t.Length == 0 && !tendina) return true;
      uint pid; GetWindowThreadProcessId(h, out pid); string nome = Programma(pid);
      if (nome == "ApplicationFrameHost") EnumChildWindows(h, delegate(IntPtr f, IntPtr __) { uint q; GetWindowThreadProcessId(f, out q); if (q != pid) { nome = Programma(q); return false; } return true; }, IntPtr.Zero);
      RETT r = Bordi(h), k; PUNTO o = new PUNTO(); GetClientRect(h, out k); ClientToScreen(h, ref o); bool ridotta = IsIconic(h);
      if (!ridotta && (r.R - r.L < 2 || r.B - r.T < 2)) return true;
      if (ridotta) { var pos = new POSTO(); pos.length = Marshal.SizeOf(pos); if (GetWindowPlacement(h, ref pos)) r = pos.normal; }
      l.Add(new Dati().Con("id", h.ToInt64().ToString()).Con("titolo", t.ToString()).Con("app", nome).Con("pid", (int)pid).Con("attiva", h == davanti).Con("ridotta", ridotta).Con("max", IsZoomed(h)).Con("normale", !tendina && !dialogo && !(arnese && !app)).Con("arnese", arnese && !app).Con("dialogo", dialogo && !tendina).Con("tendina", tendina).Con("sopra", (es & 8) != 0).Con("cornice", titolo)
        .Con("x", r.L).Con("y", r.T).Con("w", r.R - r.L).Con("h", r.B - r.T).Con("cx", o.X).Con("cy", o.Y).Con("cw", k.R).Con("ch", k.B)); return true;
    }, IntPtr.Zero); return l;
  }
  static void Sposta(IDictionary<string, object> d) {
    IntPtr h = new IntPtr(long.Parse(S(d, "id"))); if (!IsWindow(h)) return;
    if (B(d, "chiudi")) { PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); return; }
    if (Ha(d, "ridotta") && B(d, "ridotta")) { ShowWindowAsync(h, 6); return; }
    if (Ha(d, "ridotta") && IsIconic(h)) { ShowWindow(h, B(d, "attiva") ? 9 : 4); Thread.Sleep(60); }
    if (Ha(d, "w")) {
      if (IsZoomed(h) || IsIconic(h)) { ShowWindow(h, 4); Thread.Sleep(40); } int x = N(d, "x", 0), y = N(d, "y", 0), w = N(d, "w", 0), a = N(d, "h", 0);
      // Due volte: passando su un monitor con un ingrandimento diverso le misure cambiano dopo il primo spostamento. I bordi invisibili di Windows non contano.
      for (int i = 0; i < 2; i++) { RETT v, b; GetWindowRect(h, out v); b = Bordi(h); SetWindowPos(h, IntPtr.Zero, x - (b.L - v.L), y - (b.T - v.T), w + (b.L - v.L) + (v.R - b.R), a + (b.T - v.T) + (v.B - b.B), 0x14); RETT f = Bordi(h); if (Math.Abs(f.L - x) < 2 && Math.Abs(f.T - y) < 2 && Math.Abs(f.R - f.L - w) < 2 && Math.Abs(f.B - f.T - a) < 2) break; }
    }
    if (Ha(d, "max")) { if (B(d, "max")) ShowWindow(h, 3); else if (IsZoomed(h)) ShowWindow(h, 4); }
    if (Ha(d, "sopra")) SetWindowPos(h, B(d, "sopra") ? (IntPtr)(-1) : (IntPtr)(-2), 0, 0, 0, 0, 0x13);
    if (B(d, "attiva")) Davanti(h);
  }
  /** Windows lascia cambiare la finestra in primo piano solo a chi ha appena ricevuto un comando: ci si aggancia un attimo a quella davanti. */
  static void Davanti(IntPtr h) {
    if (GetForegroundWindow() == h) return; if (IsIconic(h)) ShowWindow(h, 9);
    for (int i = 0; i < 3 && GetForegroundWindow() != h; i++) { uint _; uint a = GetWindowThreadProcessId(GetForegroundWindow(), out _), io = GetCurrentThreadId(); if (i > 0) { Premi(0x12, true, 0); Premi(0x12, false, 0); } bool legato = a != 0 && a != io && AttachThreadInput(io, a, true); BringWindowToTop(h); SetForegroundWindow(h); if (legato) AttachThreadInput(io, a, false); Thread.Sleep(30); }
  }

  /* ---------- sentinella: finestre nuove, puntatore, blocco dello schermo ---------- */
  static volatile bool guardaFinestre; static volatile int passo;
  static void Sentinella() {
    long impronta = 0, ultimo = 0; IntPtr davanti = IntPtr.Zero; int px = int.MinValue, py = 0; string schermi = null; bool bloccato = false; long giro = 0;
    for (; ; ) {
      int p = passo; Thread.Sleep(p > 0 && p < 60 ? p : 60); giro++;
      try {
        if (p > 0) { PUNTO c; if (GetCursorPos(out c) && (c.X != px || c.Y != py) && Environment.TickCount - ultimo >= p) { px = c.X; py = c.Y; ultimo = Environment.TickCount; Evento("cursore", new[] { px, py }); } }
        if (giro % 8 == 0) { IntPtr s = OpenInputDesktop(0, false, 1); bool b = s == IntPtr.Zero; if (!b) { CloseDesktop(s); } if (b != bloccato) { bloccato = b; Evento("blocco", b); } }
        if (!guardaFinestre) continue;
        long h = 17; EnumWindows(delegate(IntPtr w, IntPtr _) { if (Vista(w)) h = unchecked(h + w.ToInt64() * 2654435761L ^ (w.ToInt64() << 7)); return true; }, IntPtr.Zero); IntPtr f = GetForegroundWindow();
        if (h != impronta || f != davanti) { impronta = h; davanti = f; Evento("finestre", null); }
        if (giro % 16 == 0) { string q = Json.Serialize(Monitor()); if (schermi != null && q != schermi) Evento("schermi", null); schermi = q; }
      } catch { }
    }
  }

  /* ---------- mouse e tastiera ---------- */
  static void Manda(INPUT i) { if (SendInput(1, new[] { i }, Marshal.SizeOf(typeof(INPUT))) != 1) throw new Exception("SendInput " + Marshal.GetLastWin32Error()); }
  static void Punta(int x, int y) {
    int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77), vw = GetSystemMetrics(78), vh = GetSystemMetrics(79); var i = new INPUT { type = 0 };
    i.u.mi.dx = (int)Math.Ceiling((x - vx) * 65536.0 / vw); i.u.mi.dy = (int)Math.Ceiling((y - vy) * 65536.0 / vh); i.u.mi.dwFlags = 0x8000 | 0x4000 | 1; Manda(i); PUNTO p; GetCursorPos(out p); if (p.X != x || p.Y != y) SetCursorPos(x, y);
  }
  static void Pulsante(int b, bool giu) { var i = new INPUT { type = 0 }; if (GetSystemMetrics(23) != 0 && b < 2) b = 1 - b; i.u.mi.dwFlags = b == 1 ? (giu ? 8u : 16u) : b == 2 ? (giu ? 32u : 64u) : (giu ? 2u : 4u); Manda(i); }
  static void Rotella(int passi) { var i = new INPUT { type = 0 }; i.u.mi.dwFlags = 0x800; i.u.mi.mouseData = unchecked((uint)(-120 * passi)); Manda(i); }
  static void Premi(ushort vk, bool giu, ushort car) {
    var i = new INPUT { type = 1 }; i.u.ki.wVk = vk; i.u.ki.wScan = car != 0 ? car : (ushort)MapVirtualKey(vk, 0); uint f = giu ? 0u : 2u; if (car != 0) f |= 4; else if (vk >= 0x21 && vk <= 0x2E || vk == 0x5B || vk == 0x5C || vk == 0xA3 || vk == 0xA5) f |= 1; i.u.ki.dwFlags = f; Manda(i);
  }
  static readonly HashSet<int> tenuti = new HashSet<int>();
  static void Chiavetta(int vk, string car, bool giu) {
    if (vk == 0 && !string.IsNullOrEmpty(car)) {
      // In una combinazione (Ctrl+C) serve il tasto vero; scrivendo, il carattere così com'è, qualunque sia la tastiera.
      if (tenuti.Count > 0 && car.Length == 1) { short k = VkKeyScan(char.ToLowerInvariant(car[0])); if (k != -1) vk = k & 0xff; }
      if (vk == 0) { foreach (char c in car) Premi(0, giu, c); return; }
    }
    if (vk == 0x10 || vk == 0x11 || vk == 0x12 || vk == 0x5B) { if (giu) tenuti.Add(vk); else tenuti.Remove(vk); } Premi((ushort)vk, giu, 0);
  }

  /* ---------- immagini ---------- */
  static readonly ImageCodecInfo Jpg = Array.Find(ImageCodecInfo.GetImageEncoders(), delegate(ImageCodecInfo c) { return c.MimeType == "image/jpeg"; });
  static string Codifica(Bitmap b, int q) { using (var m = new MemoryStream()) { var p = new EncoderParameters(1); p.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, (long)q); b.Save(m, Jpg, p); return Convert.ToBase64String(m.ToArray()); } }
  static Bitmap Scala(Bitmap b, Rectangle da, int w, int h) { var r = new Bitmap(w, h, PixelFormat.Format24bppRgb); using (Graphics g = Graphics.FromImage(r)) using (var a = new ImageAttributes()) { a.SetWrapMode(WrapMode.TileFlipXY); g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.DrawImage(b, new Rectangle(0, 0, w, h), da.X, da.Y, da.Width, da.Height, GraphicsUnit.Pixel, a); } return r; }
  static object Foto(int x, int y, int w, int h, int largh, int q) {
    using (var b = new Bitmap(w, h, PixelFormat.Format24bppRgb)) {
      using (Graphics g = Graphics.FromImage(b)) g.CopyFromScreen(x, y, 0, 0, new Size(w, h), CopyPixelOperation.SourceCopy); if (w <= largh) return Codifica(b, q);
      using (Bitmap r = Scala(b, new Rectangle(0, 0, w, h), largh, Math.Max(1, (int)Math.Round((double)h * largh / w)))) return Codifica(r, q);
    }
  }
  /** Ritaglia, ridimensiona o riduce ai soli grigi un'immagine già presa. */
  static object Immagine(IDictionary<string, object> d) {
    using (var m = new MemoryStream(Convert.FromBase64String(S(d, "data")))) using (var b = new Bitmap(m)) {
      var da = Ha(d, "cw") ? Rectangle.Intersect(new Rectangle(N(d, "cx", 0), N(d, "cy", 0), N(d, "cw", 1), N(d, "ch", 1)), new Rectangle(0, 0, b.Width, b.Height)) : new Rectangle(0, 0, b.Width, b.Height);
      int w = N(d, "w", da.Width), h = N(d, "h", 0); if (B(d, "nonOltre")) w = Math.Min(w, da.Width); if (h <= 0) h = Math.Max(2, (int)Math.Round((double)da.Height * w / da.Width / 2) * 2);
      using (Bitmap r = Scala(b, da, w, h)) {
        if (!B(d, "grigio")) return Codifica(r, N(d, "q", 85));
        var z = r.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb); var g = new byte[w * h]; var riga = new byte[z.Stride];
        for (int y = 0; y < h; y++) { Marshal.Copy(new IntPtr(z.Scan0.ToInt64() + (long)y * z.Stride), riga, 0, z.Stride); for (int x = 0; x < w; x++) g[y * w + x] = (byte)((riga[x * 3] * 29 + riga[x * 3 + 1] * 150 + riga[x * 3 + 2] * 77) >> 8); }
        r.UnlockBits(z); return Convert.ToBase64String(g);
      }
    }
  }

  /* ---------- appunti e cestino ---------- */
  static string Appunti(string testo) {
    for (int i = 0; ; i++) try { if (testo == null) return Clipboard.ContainsText() ? Clipboard.GetText() : null; if (testo.Length == 0) Clipboard.Clear(); else Clipboard.SetDataObject(testo, true, 5, 60); return testo; } catch (ExternalException) { if (i > 8) throw; Thread.Sleep(60); }
  }
  /** Il testo selezionato nel programma in uso: Windows non lo dice, quindi si copia e poi si rimette negli appunti ciò che c'era. */
  static object Selezione() {
    string prima = (string)ui.Invoke((Func<string>)delegate { return Appunti(null); }); uint n = GetClipboardSequenceNumber();
    foreach (ushort k in new ushort[] { 0x12, 0x10, 0x5B, 0x5C, 0x11 }) if ((GetAsyncKeyState(k) & 0x8000) != 0) Premi(k, false, 0);
    Premi(0x11, true, 0); Premi(0x43, true, 0); Premi(0x43, false, 0); Premi(0x11, false, 0); for (int i = 0; i < 24 && GetClipboardSequenceNumber() == n; i++) Thread.Sleep(25); if (GetClipboardSequenceNumber() == n) return "";
    Thread.Sleep(40); string t = (string)ui.Invoke((Func<string>)delegate { return Appunti(null); }); if (prima != null) ui.Invoke((Func<string>)delegate { return Appunti(prima); }); return t ?? "";
  }
  static void Cestina(string f) {
    var o = new OPERAZIONE { wFunc = 3, pFrom = Path.GetFullPath(f) + "\0\0", fFlags = 0x40 | 0x10 | 0x400 | 4 }; if (!File.Exists(f) && !Directory.Exists(f)) throw new Exception("Non esiste: " + f); int r = SHFileOperation(ref o); if (r != 0 || o.fAnyOperationsAborted) throw new Exception("SHFileOperation " + r);
  }

  /* ---------- processi e rete ---------- */
  static object Processi() {
    var l = new List<object>(); foreach (Process p in Process.GetProcesses()) { try { double c = 0; try { c = p.TotalProcessorTime.TotalMilliseconds; } catch { } l.Add(new Dati().Con("pid", p.Id).Con("nome", p.ProcessName).Con("cpu", c).Con("ram", p.WorkingSet64).Con("sua", p.PrivateMemorySize64)); } catch { } finally { p.Dispose(); } } return l;
  }
  static object Rete() {
    long g = 0, s = 0; foreach (var n in System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces()) { if (n.OperationalStatus != System.Net.NetworkInformation.OperationalStatus.Up || n.NetworkInterfaceType == System.Net.NetworkInformation.NetworkInterfaceType.Loopback || n.NetworkInterfaceType == System.Net.NetworkInformation.NetworkInterfaceType.Tunnel || n.Description.Contains("Virtual")) continue; var v = n.GetIPv4Statistics(); g += v.BytesReceived; s += v.BytesSent; } return new[] { g, s };
  }

  /* ---------- la finestra nascosta: riceve le scorciatoie, mostra avvisi e scritte brevi ---------- */
  class Finestrella : Form {
    readonly Dictionary<int, string> tasti = new Dictionary<int, string>(); NotifyIcon icona; Scritta scritta; int prossimo = 1;
    public Finestrella() { ShowInTaskbar = false; FormBorderStyle = FormBorderStyle.FixedToolWindow; }
    protected override void SetVisibleCore(bool v) { base.SetVisibleCore(false); }
    protected override void WndProc(ref Message m) { if (m.Msg == 0x312) { string n; if (tasti.TryGetValue(m.WParam.ToInt32(), out n)) Evento("tasto", n); } base.WndProc(ref m); }
    public object Registra(IEnumerable l) { foreach (int k in tasti.Keys) UnregisterHotKey(Handle, k); tasti.Clear(); var r = new Dati(); foreach (object o in l) { var d = (IDictionary<string, object>)o; int k = prossimo++; if (prossimo > 0xBF00) prossimo = 1; bool ok = RegisterHotKey(Handle, k, (uint)N(d, "mod", 0) | 0x4000, (uint)N(d, "vk", 0)); if (ok) tasti[k] = S(d, "id"); r[S(d, "id")] = ok; } return r; }
    public void Avvisa(string titolo, string testo) { if (icona == null) { icona = new NotifyIcon { Icon = SystemIcons.Information, Text = "OpenFryday" }; icona.BalloonTipClosed += delegate { icona.Visible = false; }; } icona.Visible = true; icona.ShowBalloonTip(6000, titolo ?? "OpenFryday", string.IsNullOrEmpty(testo) ? " " : testo, ToolTipIcon.None); }
    public void Mostra(string t) { if (scritta == null) scritta = new Scritta(); scritta.Mostra(t ?? ""); }
    public void Libera() { foreach (int k in tasti.Keys) UnregisterHotKey(Handle, k); if (icona != null) icona.Dispose(); }
  }
  /** Come quella del volume: compare in basso al centro, non prende la tastiera e sparisce da sola. */
  class Scritta : Form {
    readonly System.Windows.Forms.Timer t = new System.Windows.Forms.Timer { Interval = 1800 }; string testo = "";
    public Scritta() { FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; BackColor = Color.FromArgb(8, 11, 16); Opacity = 0.94; DoubleBuffered = true; Font = new Font("Segoe UI", 13f); t.Tick += delegate { t.Stop(); Hide(); }; }
    protected override bool ShowWithoutActivation { get { return true; } }
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x08000000 | 0x80 | 8 | 0x20; return p; } }
    public void Mostra(string x) { testo = x.Length > 120 ? x.Substring(0, 119) + "…" : x; Screen s = Screen.FromPoint(Cursor.Position); Size m = TextRenderer.MeasureText(testo, Font); Size = new Size(m.Width + 56, m.Height + 26); Location = new Point(s.WorkingArea.X + (s.WorkingArea.Width - Width) / 2, s.WorkingArea.Bottom - Height - 60); Invalidate(); Show(); t.Stop(); t.Start(); }
    protected override void OnPaint(PaintEventArgs e) { using (var p = new Pen(Color.FromArgb(61, 155, 255))) e.Graphics.DrawRectangle(p, 0, 0, Width - 1, Height - 1); TextRenderer.DrawText(e.Graphics, testo, Font, ClientRectangle, Color.FromArgb(230, 236, 245), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter); }
  }

  /* ---------- pulsanti e campi come li dichiarano i programmi (UI Automation) ---------- */
  static class Pulsanti {
    static List<AutomationElement> visti = new List<AutomationElement>();
    static readonly AutomationProperty[] Proprieta = { AutomationElement.NameProperty, AutomationElement.ControlTypeProperty, AutomationElement.BoundingRectangleProperty, AutomationElement.IsEnabledProperty, AutomationElement.IsOffscreenProperty, AutomationElement.IsPasswordProperty, AutomationElement.HelpTextProperty, AutomationElement.ClassNameProperty, AutomationElement.IsKeyboardFocusableProperty };
    static T Modo<T>(AutomationElement e, AutomationPattern p) where T : class { object o; try { return e.TryGetCurrentPattern(p, out o) ? o as T : null; } catch { return null; } }
    public static object Leggi(IDictionary<string, object> d) {
      int tetto = N(d, "tetto", 1500), ms = N(d, "ms", 3000); bool testo = B(d, "testo"); var menu = new HashSet<string>(); if (Ha(d, "menu")) foreach (object o in (IEnumerable)d["menu"]) menu.Add(Convert.ToString(o));
      var q = Stopwatch.StartNew(); var l = new List<object>(); var scritte = new List<string>(); var trovati = new List<AutomationElement>(); int n = 0;
      var c = new CacheRequest { TreeScope = TreeScope.Element | TreeScope.Children, AutomationElementMode = AutomationElementMode.Full, TreeFilter = Automation.ControlViewCondition }; foreach (AutomationProperty p in Proprieta) c.Add(p);
      AutomationElement r = AutomationElement.FromHandle(new IntPtr(long.Parse(S(d, "finestra"))));
      Action<AutomationElement, int, bool, bool> giro = null; giro = delegate(AutomationElement e, int prof, bool dentro, bool sciolto) {
        if (++n > tetto || q.ElapsedMilliseconds > ms || prof > 60) return; AutomationElement x; try { x = e.GetUpdatedCache(c); } catch { return; }
        var k = x.Cached; string t = k.ControlType == null ? "" : k.ControlType.ProgrammaticName.Replace("ControlType.", ""), nome = (string.IsNullOrEmpty(k.Name) ? k.HelpText : k.Name) ?? ""; if (k.IsOffscreen && prof > 0 && !sciolto) { if (t != "Pane" && t != "Group" && t != "Custom") return; }
        ValuePattern v = null; bool campo = false, area = false; string valore = "";
        if (t == "Edit" || t == "Document" || t == "ComboBox" || t == "Spinner") { v = Modo<ValuePattern>(x, ValuePattern.Pattern); campo = t == "Edit" || (t == "ComboBox" || t == "Spinner" || t == "Document") && v != null && !v.Current.IsReadOnly; if (t == "Document" && !campo) { string kl = k.ClassName ?? ""; campo = area = Scrivibile(kl); } area |= campo && (t == "Document" || k.BoundingRectangle.Height > 70); if (v != null && !k.IsPassword) try { valore = v.Current.Value ?? ""; } catch { } if (campo && valore == "" && !k.IsPassword) valore = Testo(x, 6000); }
        string segno = ""; if (t == "CheckBox" || t == "Button") { var g = Modo<TogglePattern>(x, TogglePattern.Pattern); if (g != null) { if (g.Current.ToggleState == ToggleState.On) segno = "spuntata"; if (t == "Button") t = "Toggle"; } } else if (t == "RadioButton" || t == "TabItem" || t == "ListItem" || t == "TreeItem") { var g = Modo<SelectionItemPattern>(x, SelectionItemPattern.Pattern); if (g != null) try { if (g.Current.IsSelected) segno = "scelta"; } catch { } }
        bool eMenu = false, svela = false; if (t == "MenuItem") { var g = Modo<ExpandCollapsePattern>(x, ExpandCollapsePattern.Pattern); eMenu = g != null && g.Current.ExpandCollapseState != ExpandCollapseState.LeafNode; if (eMenu && menu.Contains(nome.Trim())) { svela = true; try { if (g.Current.ExpandCollapseState != ExpandCollapseState.Expanded) { g.Expand(); Thread.Sleep(150); x = e.GetUpdatedCache(c); } } catch { } } }
        System.Windows.Rect b = k.BoundingRectangle; bool vuoto = b.IsEmpty || double.IsInfinity(b.Width);
        if (Utili.Contains(t) || campo) { if ((nome.Trim().Length > 0 || campo) && (sciolto || !vuoto && b.Width > 0 && b.Height > 0)) { trovati.Add(x); l.Add(new Dati().Con("k", trovati.Count - 1).Con("tipo", t).Con("nome", nome).Con("x", vuoto ? 0 : (int)b.X).Con("y", vuoto ? 0 : (int)b.Y).Con("w", vuoto ? 0 : (int)b.Width).Con("h", vuoto ? 0 : (int)b.Height).Con("campo", campo).Con("area", area).Con("password", k.IsPassword).Con("spento", !k.IsEnabled).Con("segno", segno).Con("menu", eMenu).Con("aperto", svela).Con("valore", valore.Length > 6000 ? valore.Substring(0, 6000) : valore)); } }
        else if (testo && !dentro) { string s = t == "Text" ? nome : t == "Document" ? Testo(x, 9000) : ""; if (s.Trim().Length > 0) scritte.Add(s.Trim()); }
        if (eMenu && !svela) return; if (campo && t != "ComboBox") return; AutomationElementCollection f; try { f = x.CachedChildren; } catch { return; } if (f == null) return; int i = 0; foreach (AutomationElement y in f) { if (++i > 200) break; giro(y, prof + 1, dentro || t == "Button" || t == "Toggle" || t == "ListItem" && nome != "", sciolto || svela); }
      }; giro(r, 0, false, false); lock (visti) visti = trovati; return new Dati().Con("elementi", l).Con("testo", scritte).Con("parziale", n > tetto || q.ElapsedMilliseconds > ms);
    }
    static readonly HashSet<string> Utili = new HashSet<string> { "Button", "Toggle", "CheckBox", "RadioButton", "ComboBox", "MenuItem", "TabItem", "Hyperlink", "ListItem", "TreeItem", "Slider", "Spinner", "SplitButton" };
    static bool Scrivibile(string classe) { return classe != null && (classe.IndexOf("edit", StringComparison.OrdinalIgnoreCase) >= 0 || classe.IndexOf("textbox", StringComparison.OrdinalIgnoreCase) >= 0); }
    static string Testo(AutomationElement e, int max) { var t = Modo<TextPattern>(e, TextPattern.Pattern); if (t == null) return ""; try { return t.DocumentRange.GetText(max) ?? ""; } catch { return ""; } }
    static AutomationElement Suo(int k) { lock (visti) { if (k < 0 || k >= visti.Count) throw new Exception("?"); return visti[k]; } }
    /** Vero se il programma ha accettato. Un pulsante che apre una finestra può non rispondere finché non la chiudi: si aspetta un secondo e mezzo e basta. */
    public static object Premi(int k) {
      AutomationElement e = Suo(k); bool ok = false, risposto = false; var t = new Thread(delegate() {
        try {
          var i = Modo<InvokePattern>(e, InvokePattern.Pattern); if (i != null) { i.Invoke(); ok = true; }
          else { var g = Modo<TogglePattern>(e, TogglePattern.Pattern); if (g != null) { g.Toggle(); ok = true; } else { var s = Modo<SelectionItemPattern>(e, SelectionItemPattern.Pattern); if (s != null) { s.Select(); ok = true; } else { var x = Modo<ExpandCollapsePattern>(e, ExpandCollapsePattern.Pattern); if (x != null) { if (x.Current.ExpandCollapseState == ExpandCollapseState.Expanded) x.Collapse(); else x.Expand(); ok = true; } } } }
        } catch { } risposto = true;
      }); t.IsBackground = true; t.Start(); t.Join(1500); return ok || !risposto;
    }
    /** I campi a più righe non hanno un "valore" da impostare: si scrive nella finestra del campo, e si rilegge. */
    static bool Riempi(AutomationElement e, string testo) {
      IntPtr h = new IntPtr(e.Current.NativeWindowHandle), r; if (h == IntPtr.Zero || !Scrivibile(e.Current.ClassName) || !e.Current.IsEnabled || (GetWindowLongPtr(h, -16).ToInt64() & 0x800) != 0) return false;
      SendMessageTimeoutTesto(h, 0x000C, IntPtr.Zero, testo.Replace("\r\n", "\n").Replace("\n", "\r\n"), 2, 2000, out r); return Testo(e, testo.Length + 1000).Replace("\r\n", "\n").Replace('\r', '\n').TrimEnd('\n') == testo.Replace("\r\n", "\n").TrimEnd('\n');
    }
    public static object Scrivi(int k, string testo) { AutomationElement e = Suo(k); if (e.Current.IsPassword) throw new Exception("password"); var v = Modo<ValuePattern>(e, ValuePattern.Pattern); if (v == null) return Riempi(e, testo ?? ""); if (v.Current.IsReadOnly) return false; try { v.SetValue(testo ?? ""); return (v.Current.Value ?? "").Replace("\r\n", "\n").Replace('\r', '\n') == (testo ?? "").Replace("\r\n", "\n"); } catch { return false; } }
  }

  /* ---------- user32 e compagni ---------- */
  [StructLayout(LayoutKind.Sequential)] struct PUNTO { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] struct RETT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct POSTO { public int length, flags, showCmd; public PUNTO min, max; public RETT normal; }
  [StructLayout(LayoutKind.Sequential)] struct MOUSE { public int dx, dy; public uint mouseData, dwFlags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct TASTIERA { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct UNIONE { [FieldOffset(0)] public MOUSE mi; [FieldOffset(0)] public TASTIERA ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNIONE u; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct OPERAZIONE { public IntPtr hwnd; public uint wFunc; [MarshalAs(UnmanagedType.LPWStr)] public string pFrom; [MarshalAs(UnmanagedType.LPWStr)] public string pTo; public ushort fFlags; [MarshalAs(UnmanagedType.Bool)] public bool fAnyOperationsAborted; public IntPtr hNameMappings; [MarshalAs(UnmanagedType.LPWStr)] public string lpszProgressTitle; }
  delegate bool PerFinestra(IntPtr h, IntPtr l);
  [DllImport("user32")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32")] static extern bool SetProcessDPIAware();
  [DllImport("user32")] static extern bool EnumWindows(PerFinestra f, IntPtr l);
  [DllImport("user32")] static extern bool EnumChildWindows(IntPtr h, PerFinestra f, IntPtr l);
  [DllImport("user32")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder b, int n);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder b, int n);
  [DllImport("user32", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
  [DllImport("user32")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32")] static extern bool GetWindowRect(IntPtr h, out RETT r);
  [DllImport("user32")] static extern bool GetClientRect(IntPtr h, out RETT r);
  [DllImport("user32")] static extern bool ClientToScreen(IntPtr h, ref PUNTO p);
  [DllImport("user32")] static extern bool GetWindowPlacement(IntPtr h, ref POSTO p);
  [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32")] static extern bool AttachThreadInput(uint a, uint b, bool si);
  [DllImport("kernel32")] static extern uint GetCurrentThreadId();
  [DllImport("user32")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32", CharSet = CharSet.Unicode, EntryPoint = "SendMessageTimeoutW")] static extern IntPtr SendMessageTimeoutTesto(IntPtr h, uint m, IntPtr w, string l, uint come, uint ms, out IntPtr r);
  [DllImport("user32")] static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32")] static extern bool SetWindowPos(IntPtr h, IntPtr dopo, int x, int y, int w, int a, uint f);
  [DllImport("user32")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32")] static extern bool GetCursorPos(out PUNTO p);
  [DllImport("user32")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int s);
  [DllImport("user32")] static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32", CharSet = CharSet.Unicode)] static extern short VkKeyScan(char c);
  [DllImport("user32")] static extern short GetAsyncKeyState(int k);
  [DllImport("user32")] static extern int GetSystemMetrics(int i);
  [DllImport("user32")] static extern bool LockWorkStation();
  [DllImport("user32")] static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint vk);
  [DllImport("user32")] static extern bool UnregisterHotKey(IntPtr h, int id);
  [DllImport("user32")] static extern uint GetClipboardSequenceNumber();
  [DllImport("user32")] static extern IntPtr OpenInputDesktop(uint f, bool e, uint a);
  [DllImport("user32")] static extern bool CloseDesktop(IntPtr d);
  [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RETT r, int n);
  [DllImport("dwmapi", EntryPoint = "DwmGetWindowAttribute")] static extern int DwmGetWindowAttributeInt(IntPtr h, int a, out int r, int n);
  [DllImport("kernel32")] static extern IntPtr OpenProcess(uint a, bool e, uint p);
  [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int f, StringBuilder b, ref int n);
  [DllImport("shell32", CharSet = CharSet.Unicode)] static extern int SHFileOperation(ref OPERAZIONE o);

  /* ---------- volume ---------- */
  static class Audio {
    public static IMMDevice Predefinito(bool uscita) { var e = (IMMDeviceEnumerator)new Enumeratore(); IMMDevice d; int r = e.GetDefaultAudioEndpoint(uscita ? 0 : 1, uscita ? 1 : 0, out d); if (r != 0) throw new Exception(uscita ? "Nessuna uscita audio" : "Nessun microfono"); return d; }
    public static object Volume(IDictionary<string, object> d) {
      object o; Guid g = typeof(IAudioEndpointVolume).GUID, vuoto = Guid.Empty; Marshal.ThrowExceptionForHR(Predefinito(true).Activate(ref g, 23, IntPtr.Zero, out o)); var v = (IAudioEndpointVolume)o;
      if (Ha(d, "valore")) Marshal.ThrowExceptionForHR(v.SetMasterVolumeLevelScalar(Math.Max(0, Math.Min(100, N(d, "valore", 50))) / 100f, ref vuoto)); if (Ha(d, "muto")) Marshal.ThrowExceptionForHR(v.SetMute(B(d, "muto"), ref vuoto) & unchecked((int)0x80000000)); float f; bool m; v.GetMasterVolumeLevelScalar(out f); v.GetMute(out m); return new Dati().Con("valore", (int)Math.Round(f * 100)).Con("muto", m);
    }
  }
}

/* ---------- suono: microfono e ciò che esce dalle casse (WASAPI) ---------- */
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumeratore { }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDeviceEnumerator { [PreserveSig] int EnumAudioEndpoints(int f, int m, out IntPtr d); [PreserveSig] int GetDefaultAudioEndpoint(int f, int r, out IMMDevice d); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDevice { [PreserveSig] int Activate(ref Guid i, int c, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioEndpointVolume {
  [PreserveSig] int RegisterControlChangeNotify(IntPtr p); [PreserveSig] int UnregisterControlChangeNotify(IntPtr p); [PreserveSig] int GetChannelCount(out int n); [PreserveSig] int SetMasterVolumeLevel(float v, ref Guid g); [PreserveSig] int SetMasterVolumeLevelScalar(float v, ref Guid g); [PreserveSig] int GetMasterVolumeLevel(out float v); [PreserveSig] int GetMasterVolumeLevelScalar(out float v);
  [PreserveSig] int SetChannelVolumeLevel(uint c, float v, ref Guid g); [PreserveSig] int SetChannelVolumeLevelScalar(uint c, float v, ref Guid g); [PreserveSig] int GetChannelVolumeLevel(uint c, out float v); [PreserveSig] int GetChannelVolumeLevelScalar(uint c, out float v); [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, ref Guid g); [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
}
[ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioClient {
  [PreserveSig] int Initialize(int modo, uint f, long durata, long periodo, [In] byte[] formato, IntPtr sessione); [PreserveSig] int GetBufferSize(out uint n); [PreserveSig] int GetStreamLatency(out long l); [PreserveSig] int GetCurrentPadding(out uint n); [PreserveSig] int IsFormatSupported(int m, IntPtr f, IntPtr v); [PreserveSig] int GetMixFormat(out IntPtr f); [PreserveSig] int GetDevicePeriod(out long a, out long b); [PreserveSig] int Start(); [PreserveSig] int Stop(); [PreserveSig] int Reset(); [PreserveSig] int SetEventHandle(IntPtr h); [PreserveSig] int GetService(ref Guid i, [MarshalAs(UnmanagedType.IUnknown)] out object o);
}
[ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioCaptureClient { [PreserveSig] int GetBuffer(out IntPtr d, out uint n, out uint f, out ulong p, out ulong q); [PreserveSig] int ReleaseBuffer(uint n); [PreserveSig] int GetNextPacketSize(out uint n); }
static class Suono {
  /** Campioni a 16 bit sull'uscita del programma finché qualcuno li legge. Quando non suona niente Windows non manda nulla: si riempie di silenzio, così il tempo resta giusto. */
  public static int Registra(bool pc, int hz, int canali, Stream su) {
    try {
      var e = (IMMDeviceEnumerator)new Enumeratore(); IMMDevice d; if (e.GetDefaultAudioEndpoint(pc ? 0 : 1, pc ? 1 : 0, out d) != 0) { Console.Error.WriteLine(pc ? "Nessuna uscita audio" : "Nessun microfono"); return 2; }
      object o; Guid g = typeof(IAudioClient).GUID; Marshal.ThrowExceptionForHR(d.Activate(ref g, 23, IntPtr.Zero, out o)); var c = (IAudioClient)o; int q = canali * 2; var f = new byte[18];
      BitConverter.GetBytes((ushort)1).CopyTo(f, 0); BitConverter.GetBytes((ushort)canali).CopyTo(f, 2); BitConverter.GetBytes(hz).CopyTo(f, 4); BitConverter.GetBytes(hz * q).CopyTo(f, 8); BitConverter.GetBytes((ushort)q).CopyTo(f, 12); BitConverter.GetBytes((ushort)16).CopyTo(f, 14);
      Marshal.ThrowExceptionForHR(c.Initialize(0, 0x80000000u | 0x08000000u | (pc ? 0x20000u : 0u), 5000000, 0, f, IntPtr.Zero)); g = typeof(IAudioCaptureClient).GUID; Marshal.ThrowExceptionForHR(c.GetService(ref g, out o)); var k = (IAudioCaptureClient)o; Marshal.ThrowExceptionForHR(c.Start());
      var t = Stopwatch.StartNew(); long dati = 0; for (; ; ) {
        Thread.Sleep(20); uint n; for (; ; ) { Marshal.ThrowExceptionForHR(k.GetNextPacketSize(out n)); if (n == 0) break; IntPtr p; uint fl; ulong a, b; Marshal.ThrowExceptionForHR(k.GetBuffer(out p, out n, out fl, out a, out b)); var x = new byte[n * q]; if ((fl & 2) == 0) Marshal.Copy(p, x, 0, x.Length); k.ReleaseBuffer(n); su.Write(x, 0, x.Length); dati += n; }
        if (pc) { long manca = t.ElapsedMilliseconds * hz / 1000 - dati; if (manca > hz / 4) { manca -= hz / 20; su.Write(new byte[manca * q], 0, (int)(manca * q)); dati += manca; } } su.Flush();
      }
    } catch (IOException) { return 0; } catch (Exception x) { Console.Error.WriteLine(x.Message); return 1; }
  }
}
