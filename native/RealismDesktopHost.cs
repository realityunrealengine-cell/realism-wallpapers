// RealismDesktopHost — native Windows companion of Realism Wallpapers.
//
// Long-running helper that talks to the Electron main process over stdin/stdout
// (one command per line in, one JSON object per line out). It is responsible for:
//   * placing live-wallpaper windows into the desktop layer, behind the desktop icons
//     (classic WorkerW layout on Windows 10/11 and the new Progman layout of Win11 24H2+);
//   * setting static wallpapers through SystemParametersInfo + the registry style keys;
//   * watching for fullscreen / maximized foreground applications (to pause playback);
//   * detecting explorer.exe restarts so the live wallpaper can be re-attached.
// It exits by itself when stdin closes (the app quit or crashed), so it never lingers.
//
// Built with the C# 5 compiler that ships with the .NET Framework 4.x (part of Windows 10/11).

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32;

namespace Realism
{
    internal static class Native
    {
        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT { public int Left, Top, Right, Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT { public int X, Y; }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct MONITORINFO
        {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public uint dwFlags;
        }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string name);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string name);
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
        [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
        [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr SetParent(IntPtr child, IntPtr parent);
        [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
        [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
        [DllImport("user32.dll")] public static extern int MapWindowPoints(IntPtr from, IntPtr to, ref RECT r, int count);
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int max);
        [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr hWnd, uint flags);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool GetMonitorInfo(IntPtr hMon, ref MONITORINFO mi);
        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int idx);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int idx, IntPtr val);
        [DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(IntPtr hWnd, uint key, byte alpha, uint flags);
        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);
        [DllImport("user32.dll")] public static extern bool RedrawWindow(IntPtr hWnd, IntPtr rect, IntPtr rgn, uint flags);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] public static extern bool SystemParametersInfo(uint action, uint param, string pv, uint winIni);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] public static extern bool SystemParametersInfo(uint action, uint param, StringBuilder pv, uint winIni);
        [DllImport("user32.dll")] public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr ctx);
        [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
        [DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);
        [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hWnd, int attr, out int value, int size);

        public const uint SMTO_NORMAL = 0x0000;
        public const uint SWP_NOSIZE = 0x0001, SWP_NOMOVE = 0x0002, SWP_NOZORDER = 0x0004, SWP_NOACTIVATE = 0x0010,
                          SWP_SHOWWINDOW = 0x0040, SWP_FRAMECHANGED = 0x0020;
        public const int GWL_STYLE = -16, GWL_EXSTYLE = -20;
        public const long WS_CHILD = 0x40000000L, WS_POPUP = 0x80000000L, WS_CAPTION = 0x00C00000L, WS_THICKFRAME = 0x00040000L;
        public const long WS_EX_LAYERED = 0x00080000L, WS_EX_TOOLWINDOW = 0x00000080L, WS_EX_APPWINDOW = 0x00040000L,
                          WS_EX_NOACTIVATE = 0x08000000L, WS_EX_TRANSPARENT = 0x00000020L;
        public const uint LWA_ALPHA = 0x2;
        public const uint SPI_GETDESKWALLPAPER = 0x0073, SPI_SETDESKWALLPAPER = 0x0014;
        public const uint SPIF_UPDATEINIFILE = 0x01, SPIF_SENDCHANGE = 0x02;
        public const uint MONITOR_DEFAULTTONEAREST = 2;
        public const uint RDW_INVALIDATE = 0x1, RDW_ERASE = 0x4, RDW_ALLCHILDREN = 0x80, RDW_UPDATENOW = 0x100;
        public const int DWMWA_CLOAKED = 14;
    }

    internal sealed class Attached
    {
        public IntPtr Hwnd;
        public int X, Y, W, H;
        public IntPtr Parent;
    }

    internal static class Program
    {
        static readonly object OutLock = new object();
        static readonly object StateLock = new object();
        static readonly Dictionary<long, Attached> AttachedWindows = new Dictionary<long, Attached>();
        static uint ownerPid;
        static IntPtr lastProgman = IntPtr.Zero;
        static bool lastFullscreen, lastMaximized;
        static volatile bool running = true;

        static void Emit(string json)
        {
            lock (OutLock)
            {
                Console.Out.WriteLine(json);
                Console.Out.Flush();
            }
        }

        static string Esc(string s)
        {
            if (s == null) return "";
            var sb = new StringBuilder();
            foreach (char c in s)
            {
                if (c == '"' || c == '\\') { sb.Append('\\').Append(c); }
                else if (c < 0x20) { sb.Append("\\u").Append(((int)c).ToString("x4")); }
                else sb.Append(c);
            }
            return sb.ToString();
        }

        static string ClassOf(IntPtr h)
        {
            var sb = new StringBuilder(256);
            Native.GetClassName(h, sb, sb.Capacity);
            return sb.ToString();
        }

        static int Main(string[] args)
        {
            try { Native.SetProcessDpiAwarenessContext(new IntPtr(-4)); }
            catch { try { Native.SetProcessDPIAware(); } catch { } }

            Console.InputEncoding = new UTF8Encoding(false);
            Console.OutputEncoding = new UTF8Encoding(false);

            // One-shot CLI mode (used for diagnostics and by tests).
            if (args.Length > 0 && args[0] != "--daemon")
            {
                string line = string.Join(" ", args);
                Handle(line);
                return 0;
            }
            for (int i = 0; i < args.Length - 1; i++)
                if (args[i] == "--owner") uint.TryParse(args[i + 1], out ownerPid);

            var watcher = new Thread(WatchLoop) { IsBackground = true, Name = "watch" };
            watcher.Start();
            Emit("{\"type\":\"ready\",\"build\":" + Environment.OSVersion.Version.Build + ",\"layout\":\"" + DescribeLayout() + "\"}");

            string cmd;
            while (running && (cmd = Console.In.ReadLine()) != null)
            {
                cmd = cmd.Trim();
                if (cmd.Length == 0) continue;
                if (cmd == "exit") break;
                try { Handle(cmd); }
                catch (Exception ex) { Emit("{\"type\":\"error\",\"message\":\"" + Esc(ex.Message) + "\"}"); }
            }
            running = false;
            return 0;
        }

        // ---------------------------------------------------------------- commands
        static void Handle(string line)
        {
            string id = "";
            // Optional request id prefix: "#12 attach ..."
            if (line.StartsWith("#"))
            {
                int sp = line.IndexOf(' ');
                if (sp > 0) { id = line.Substring(1, sp - 1); line = line.Substring(sp + 1); }
            }
            string[] p = line.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
            string verb = p.Length > 0 ? p[0].ToLowerInvariant() : "";
            string idJson = "\"id\":\"" + Esc(id) + "\"";

            switch (verb)
            {
                case "attach":
                {
                    IntPtr hwnd = new IntPtr(long.Parse(p[1], CultureInfo.InvariantCulture));
                    int x = int.Parse(p[2]), y = int.Parse(p[3]), w = int.Parse(p[4]), h = int.Parse(p[5]);
                    string mode;
                    bool ok = Attach(hwnd, x, y, w, h, out mode);
                    if (ok)
                        lock (StateLock) AttachedWindows[hwnd.ToInt64()] = new Attached { Hwnd = hwnd, X = x, Y = y, W = w, H = h, Parent = Native.GetParent(hwnd) };
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"attach\",\"ok\":" + (ok ? "true" : "false") + ",\"mode\":\"" + mode + "\"}");
                    break;
                }
                case "move":
                {
                    IntPtr hwnd = new IntPtr(long.Parse(p[1], CultureInfo.InvariantCulture));
                    int x = int.Parse(p[2]), y = int.Parse(p[3]), w = int.Parse(p[4]), h = int.Parse(p[5]);
                    bool ok = Place(hwnd, Native.GetParent(hwnd), x, y, w, h);
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"move\",\"ok\":" + (ok ? "true" : "false") + "}");
                    break;
                }
                case "detach":
                {
                    IntPtr hwnd = new IntPtr(long.Parse(p[1], CultureInfo.InvariantCulture));
                    lock (StateLock) AttachedWindows.Remove(hwnd.ToInt64());
                    if (Native.IsWindow(hwnd))
                    {
                        Native.ShowWindow(hwnd, 0);
                        Native.SetParent(hwnd, IntPtr.Zero);
                    }
                    RefreshDesktop();
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"detach\",\"ok\":true}");
                    break;
                }
                case "refresh":
                    RefreshDesktop();
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"refresh\",\"ok\":true}");
                    break;
                case "setwallpaper":
                {
                    // setwallpaper <style> <path with spaces>
                    string style = p[1];
                    int idx = line.IndexOf(p[1], line.IndexOf(' ') + 1) + p[1].Length + 1;
                    string path = line.Substring(idx).Trim();
                    bool ok = SetWallpaper(path, style);
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"setwallpaper\",\"ok\":" + (ok ? "true" : "false") + "}");
                    break;
                }
                case "getwallpaper":
                {
                    var sb = new StringBuilder(1024);
                    Native.SystemParametersInfo(Native.SPI_GETDESKWALLPAPER, (uint)sb.Capacity, sb, 0);
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"getwallpaper\",\"ok\":true,\"path\":\"" + Esc(sb.ToString()) + "\"}");
                    break;
                }
                case "layout":
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"layout\",\"ok\":true,\"layout\":\"" + DescribeLayout() + "\"}");
                    break;
                case "inspect":
                {
                    // Diagnostics: report the parent chain of a window.
                    IntPtr hwnd = new IntPtr(long.Parse(p[1], CultureInfo.InvariantCulture));
                    var chain = new StringBuilder();
                    IntPtr cur = hwnd;
                    for (int i = 0; i < 6 && cur != IntPtr.Zero; i++)
                    {
                        if (chain.Length > 0) chain.Append(" > ");
                        chain.Append(ClassOf(cur));
                        cur = Native.GetParent(cur);
                    }
                    Native.RECT r; Native.GetWindowRect(hwnd, out r);
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"inspect\",\"ok\":true,\"chain\":\"" + Esc(chain.ToString()) +
                         "\",\"rect\":[" + r.Left + "," + r.Top + "," + r.Right + "," + r.Bottom + "],\"visible\":" + (Native.IsWindowVisible(hwnd) ? "true" : "false") + "}");
                    break;
                }
                case "ping":
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"ping\",\"ok\":true}");
                    break;
                default:
                    Emit("{\"type\":\"result\"," + idJson + ",\"cmd\":\"" + Esc(verb) + "\",\"ok\":false,\"message\":\"unknown command\"}");
                    break;
            }
        }

        // ---------------------------------------------------------------- desktop layer
        struct DesktopLayer
        {
            public IntPtr Progman, WorkerW, DefView;
            public bool Modern; // Win11 24H2+: WorkerW is a child of Progman
        }

        static DesktopLayer FindLayer(bool spawn)
        {
            var layer = new DesktopLayer();
            layer.Progman = Native.FindWindow("Progman", null);
            if (layer.Progman == IntPtr.Zero) return layer;

            if (spawn)
            {
                // Ask Progman to create the WorkerW that sits between the wallpaper and the icons.
                IntPtr res;
                Native.SendMessageTimeout(layer.Progman, 0x052C, new IntPtr(0xD), new IntPtr(0x1), Native.SMTO_NORMAL, 1000, out res);
                Native.SendMessageTimeout(layer.Progman, 0x052C, IntPtr.Zero, IntPtr.Zero, Native.SMTO_NORMAL, 1000, out res);
            }

            // Windows 11 24H2+ layout: Progman { SHELLDLL_DefView, WorkerW }
            IntPtr childWorker = Native.FindWindowEx(layer.Progman, IntPtr.Zero, "WorkerW", null);
            if (childWorker != IntPtr.Zero)
            {
                layer.Modern = true;
                layer.WorkerW = childWorker;
                layer.DefView = Native.FindWindowEx(layer.Progman, IntPtr.Zero, "SHELLDLL_DefView", null);
                return layer;
            }

            // Classic layout: top-level WorkerW (with DefView) followed by an empty WorkerW.
            IntPtr found = IntPtr.Zero, defView = IntPtr.Zero;
            Native.EnumWindows(delegate (IntPtr top, IntPtr lp)
            {
                IntPtr dv = Native.FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (dv != IntPtr.Zero)
                {
                    defView = dv;
                    found = Native.FindWindowEx(IntPtr.Zero, top, "WorkerW", null);
                }
                return true;
            }, IntPtr.Zero);
            layer.WorkerW = found;
            layer.DefView = defView;
            return layer;
        }

        static string DescribeLayout()
        {
            var l = FindLayer(false);
            if (l.Progman == IntPtr.Zero) return "no-shell";
            if (l.Modern) return "progman-24h2";
            return l.WorkerW != IntPtr.Zero ? "workerw" : "progman";
        }

        static bool Attach(IntPtr hwnd, int x, int y, int w, int h, out string mode)
        {
            mode = "none";
            if (!Native.IsWindow(hwnd)) return false;

            DesktopLayer layer = new DesktopLayer();
            for (int attempt = 0; attempt < 10; attempt++)
            {
                layer = FindLayer(true);
                if (layer.Progman != IntPtr.Zero && (layer.WorkerW != IntPtr.Zero || layer.Modern)) break;
                Thread.Sleep(150);
            }
            if (layer.Progman == IntPtr.Zero) return false;
            lastProgman = layer.Progman;

            // Turn the Electron window into a borderless, non-activating child window.
            long style = Native.GetWindowLongPtr(hwnd, Native.GWL_STYLE).ToInt64();
            style &= ~(Native.WS_POPUP | Native.WS_CAPTION | Native.WS_THICKFRAME);
            style |= Native.WS_CHILD;
            Native.SetWindowLongPtr(hwnd, Native.GWL_STYLE, new IntPtr(style));
            long ex = Native.GetWindowLongPtr(hwnd, Native.GWL_EXSTYLE).ToInt64();
            ex &= ~Native.WS_EX_APPWINDOW;
            ex |= Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE;

            IntPtr parent;
            if (layer.Modern)
            {
                // Progman is composited with DirectComposition on 24H2+: the child must be layered
                // (fully opaque) and sit right below SHELLDLL_DefView, above the static WorkerW.
                ex |= Native.WS_EX_LAYERED;
                Native.SetWindowLongPtr(hwnd, Native.GWL_EXSTYLE, new IntPtr(ex));
                Native.SetLayeredWindowAttributes(hwnd, 0, 255, Native.LWA_ALPHA);
                parent = layer.Progman;
                Native.SetParent(hwnd, parent);
                if (layer.DefView != IntPtr.Zero)
                    Native.SetWindowPos(hwnd, layer.DefView, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                if (layer.WorkerW != IntPtr.Zero)
                    Native.SetWindowPos(layer.WorkerW, hwnd, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                mode = "progman-24h2";
            }
            else if (layer.WorkerW != IntPtr.Zero)
            {
                Native.SetWindowLongPtr(hwnd, Native.GWL_EXSTYLE, new IntPtr(ex));
                parent = layer.WorkerW;
                Native.SetParent(hwnd, parent);
                mode = "workerw";
            }
            else
            {
                // Fallback (e.g. some custom shells): directly under Progman, below the icons.
                Native.SetWindowLongPtr(hwnd, Native.GWL_EXSTYLE, new IntPtr(ex));
                parent = layer.Progman;
                Native.SetParent(hwnd, parent);
                if (layer.DefView != IntPtr.Zero)
                    Native.SetWindowPos(hwnd, layer.DefView, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                mode = "progman";
            }

            bool placed = Place(hwnd, parent, x, y, w, h);
            Native.ShowWindow(hwnd, 4 /* SW_SHOWNOACTIVATE */);
            return placed && Native.GetParent(hwnd) == parent;
        }

        // x/y/w/h are physical screen coordinates; converted to the parent's client space.
        static bool Place(IntPtr hwnd, IntPtr parent, int x, int y, int w, int h)
        {
            var r = new Native.RECT { Left = x, Top = y, Right = x + w, Bottom = y + h };
            if (parent != IntPtr.Zero) Native.MapWindowPoints(IntPtr.Zero, parent, ref r, 2);
            return Native.SetWindowPos(hwnd, IntPtr.Zero, r.Left, r.Top, w, h,
                Native.SWP_NOZORDER | Native.SWP_NOACTIVATE | Native.SWP_FRAMECHANGED | Native.SWP_SHOWWINDOW);
        }

        static void RefreshDesktop()
        {
            // Re-applying the current wallpaper makes Explorer repaint the desktop layer,
            // which removes any leftover frame of a detached live wallpaper.
            var sb = new StringBuilder(1024);
            Native.SystemParametersInfo(Native.SPI_GETDESKWALLPAPER, (uint)sb.Capacity, sb, 0);
            Native.SystemParametersInfo(Native.SPI_SETDESKWALLPAPER, 0, sb.ToString(), Native.SPIF_SENDCHANGE);
            var layer = FindLayer(false);
            if (layer.WorkerW != IntPtr.Zero)
                Native.RedrawWindow(layer.WorkerW, IntPtr.Zero, IntPtr.Zero, Native.RDW_INVALIDATE | Native.RDW_ERASE | Native.RDW_ALLCHILDREN | Native.RDW_UPDATENOW);
        }

        static bool SetWallpaper(string path, string style)
        {
            if (!File.Exists(path)) return false;
            string ws = "10", tile = "0";
            switch ((style ?? "fill").ToLowerInvariant())
            {
                case "fit": ws = "6"; break;
                case "stretch": ws = "2"; break;
                case "center": ws = "0"; break;
                case "tile": ws = "0"; tile = "1"; break;
                case "span": ws = "22"; break;
                default: ws = "10"; break;
            }
            using (var key = Registry.CurrentUser.OpenSubKey(@"Control Panel\Desktop", true))
            {
                if (key != null)
                {
                    key.SetValue("WallpaperStyle", ws);
                    key.SetValue("TileWallpaper", tile);
                    // Keep JPEG wallpapers at full quality (Windows re-encodes them at 85% by default).
                    key.SetValue("JPEGImportQuality", 100, RegistryValueKind.DWord);
                }
            }
            return Native.SystemParametersInfo(Native.SPI_SETDESKWALLPAPER, 0, path, Native.SPIF_UPDATEINIFILE | Native.SPIF_SENDCHANGE);
        }

        // ---------------------------------------------------------------- watcher
        static void WatchLoop()
        {
            lastProgman = Native.FindWindow("Progman", null);
            while (running)
            {
                try
                {
                    if (ownerPid != 0 && !ProcessAlive(ownerPid)) { Environment.Exit(0); }
                    CheckExplorer();
                    CheckForeground();
                    CheckAttached();
                }
                catch { }
                Thread.Sleep(1000);
            }
        }

        static bool ProcessAlive(uint pid)
        {
            try { var p = Process.GetProcessById((int)pid); return !p.HasExited; }
            catch { return false; }
        }

        static void CheckExplorer()
        {
            IntPtr progman = Native.FindWindow("Progman", null);
            if (progman == IntPtr.Zero) return; // explorer is (re)starting — wait
            if (progman != lastProgman)
            {
                // Wait until the new shell finished building the desktop.
                for (int i = 0; i < 40; i++)
                {
                    if (Native.FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) break;
                    bool any = false;
                    Native.EnumWindows(delegate (IntPtr top, IntPtr lp)
                    {
                        if (Native.FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) any = true;
                        return !any;
                    }, IntPtr.Zero);
                    if (any) break;
                    Thread.Sleep(250);
                }
                lastProgman = progman;
                lock (StateLock) AttachedWindows.Clear();
                Emit("{\"type\":\"explorer-restarted\",\"layout\":\"" + DescribeLayout() + "\"}");
            }
        }

        static void CheckAttached()
        {
            List<Attached> lost = new List<Attached>();
            lock (StateLock)
            {
                foreach (var a in AttachedWindows.Values)
                {
                    if (!Native.IsWindow(a.Hwnd)) { lost.Add(a); continue; }
                    if (!Native.IsWindow(a.Parent) || Native.GetParent(a.Hwnd) != a.Parent) lost.Add(a);
                }
                foreach (var a in lost) AttachedWindows.Remove(a.Hwnd.ToInt64());
            }
            foreach (var a in lost)
                Emit("{\"type\":\"detached\",\"hwnd\":\"" + a.Hwnd.ToInt64() + "\",\"alive\":" + (Native.IsWindow(a.Hwnd) ? "true" : "false") + "}");
        }

        static bool IsShellWindow(IntPtr h)
        {
            string c = ClassOf(h);
            return c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" ||
                   c == "Windows.UI.Core.CoreWindow" || c == "XamlExplorerHostIslandWindow" || c == "TopLevelWindowForOverflowXamlIsland" ||
                   c == "NotifyIconOverflowWindow" || c == "MultitaskingViewFrame" || c == "ForegroundStaging";
        }

        static void CheckForeground()
        {
            bool fullscreen = false, maximized = false;
            IntPtr fg = Native.GetForegroundWindow();
            if (fg != IntPtr.Zero && !IsShellWindow(fg) && Native.IsWindowVisible(fg) && !Native.IsIconic(fg))
            {
                uint pid;
                Native.GetWindowThreadProcessId(fg, out pid);
                int cloaked;
                bool isCloaked = Native.DwmGetWindowAttribute(fg, Native.DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0;
                if (pid != ownerPid && !isCloaked)
                {
                    Native.RECT wr;
                    Native.GetWindowRect(fg, out wr);
                    var mi = new Native.MONITORINFO { cbSize = Marshal.SizeOf(typeof(Native.MONITORINFO)) };
                    IntPtr mon = Native.MonitorFromWindow(fg, Native.MONITOR_DEFAULTTONEAREST);
                    if (Native.GetMonitorInfo(mon, ref mi))
                    {
                        fullscreen = wr.Left <= mi.rcMonitor.Left && wr.Top <= mi.rcMonitor.Top &&
                                     wr.Right >= mi.rcMonitor.Right && wr.Bottom >= mi.rcMonitor.Bottom;
                    }
                    maximized = fullscreen || Native.IsZoomed(fg);
                }
            }
            int quns;
            if (Native.SHQueryUserNotificationState(out quns) == 0)
            {
                // QUNS_BUSY(2) fullscreen app, QUNS_RUNNING_D3D_FULL_SCREEN(3), QUNS_PRESENTATION_MODE(4)
                if (quns == 3 || quns == 4) fullscreen = true;
                if (quns == 2 && fg != IntPtr.Zero && !IsShellWindow(fg)) fullscreen = true;
            }
            if (fullscreen) maximized = true;

            if (fullscreen != lastFullscreen || maximized != lastMaximized)
            {
                lastFullscreen = fullscreen; lastMaximized = maximized;
                Emit("{\"type\":\"foreground\",\"fullscreen\":" + (fullscreen ? "true" : "false") + ",\"maximized\":" + (maximized ? "true" : "false") + "}");
            }
        }
    }
}
