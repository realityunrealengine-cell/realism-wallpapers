// Test-only tool: renders the desktop window tree (Progman) via PrintWindow into a PNG,
// so the live-wallpaper layer can be verified without minimizing the user's windows.
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
static class C {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string c, string n);
  [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr SetProcessDpiAwarenessContext(IntPtr c);
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  static int Main(string[] a) {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch {}
    IntPtr h = FindWindow("Progman", null);
    if (a.Length > 1) h = new IntPtr(long.Parse(a[1]));
    RECT r; GetWindowRect(h, out r);
    int w = r.R - r.L, hh = r.B - r.T;
    Console.WriteLine("hwnd=" + h + " rect=" + r.L + "," + r.T + "," + w + "x" + hh);
    using (var bmp = new Bitmap(w, hh)) {
      using (var g = Graphics.FromImage(bmp)) { IntPtr dc = g.GetHdc(); bool ok = PrintWindow(h, dc, 2); g.ReleaseHdc(dc); Console.WriteLine("printwindow=" + ok); }
      using (var small = new Bitmap(bmp, w / 2, hh / 2)) small.Save(a[0], ImageFormat.Png);
    }
    return 0;
  }
}
