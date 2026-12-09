using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

internal static class Launcher
{
    [STAThread]
    private static int Main(string[] args)
    {
        string page = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Workbench.html");
        string[] paths = {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
        };
        try {
            if (!File.Exists(page)) throw new FileNotFoundException("Workbench.html 파일을 실행 파일과 같은 폴더에 두세요.");
            string browser = Array.Find(paths, File.Exists);
            if (args.Length == 1 && args[0] == "--check") return browser == null ? 2 : 0;
            if (browser == null) Process.Start(new ProcessStartInfo(page) { UseShellExecute = true });
            else Process.Start(new ProcessStartInfo(browser, "--app=\"" + new Uri(page).AbsoluteUri + "\"") { UseShellExecute = false });
            return 0;
        } catch (Exception ex) {
            MessageBox.Show(ex.Message, "Ember Workbench", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}

