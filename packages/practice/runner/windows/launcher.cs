// Runs one program under a Windows job: its memory, processor time and number of processes are
// limited, and every process it starts dies with this one, which dies with VS Code. Limits against
// accidents, not a sandbox. Compiled on the user's machine by the csc.exe that is part of Windows,
// which knows C# 5.
//   launcher.exe <memory bytes> <cpu seconds> <processes> <parent pid> -- <command line>
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

static class Launcher {
    // Mirrored in run-tests.ts.
    const int OutOfMemory = 0x49500001;

    [StructLayout(LayoutKind.Sequential)]
    struct BasicLimits {
        public long PerProcessUserTimeLimit;
        public long PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize;
        public UIntPtr MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass;
        public uint SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct ExtendedLimits {
        public BasicLimits Basic;
        public ulong Io1, Io2, Io3, Io4, Io5, Io6;
        public UIntPtr ProcessMemoryLimit;
        public UIntPtr JobMemoryLimit;
        public UIntPtr PeakProcessMemoryUsed;
        public UIntPtr PeakJobMemoryUsed;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct StartupInfo {
        public int cb;
        public string lpReserved, lpDesktop, lpTitle;
        public int dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
        public short wShowWindow, cbReserved2;
        public IntPtr lpReserved2, hStdInput, hStdOutput, hStdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct ProcessInfo {
        public IntPtr hProcess, hThread;
        public int dwProcessId, dwThreadId;
    }

    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32", SetLastError = true)]
    static extern bool SetInformationJobObject(IntPtr job, int kind, ref ExtendedLimits info, int size);
    [DllImport("kernel32", SetLastError = true)]
    static extern bool QueryInformationJobObject(IntPtr job, int kind, ref ExtendedLimits info, int size, IntPtr length);
    [DllImport("kernel32", SetLastError = true)]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32")]
    static extern IntPtr GetCurrentProcess();
    [DllImport("kernel32", SetLastError = true)]
    static extern IntPtr OpenProcess(int access, bool inherit, int pid);
    [DllImport("kernel32")]
    static extern IntPtr GetStdHandle(int which);
    [DllImport("kernel32")]
    static extern bool SetHandleInformation(IntPtr handle, int mask, int flags);
    [DllImport("kernel32")]
    static extern int SetErrorMode(int mode);
    [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CreateProcess(string app, StringBuilder line, IntPtr pa, IntPtr ta, bool inherit, int flags,
        IntPtr env, string dir, ref StartupInfo si, out ProcessInfo pi);
    [DllImport("kernel32")]
    static extern int WaitForMultipleObjects(int count, IntPtr[] handles, bool all, int ms);
    [DllImport("kernel32")]
    static extern bool GetExitCodeProcess(IntPtr process, out int code);

    static void Check(bool ok, string what) {
        if (!ok) throw new Win32Exception(Marshal.GetLastWin32Error(), what);
    }

    static IntPtr Std(int which) {
        IntPtr h = GetStdHandle(which);
        SetHandleInformation(h, 1, 1);
        return h;
    }

    static int Main(string[] args) {
        try {
            return Run(args);
        } catch (Exception e) {
            Console.Error.WriteLine("launcher: " + e.Message);
            return 1;
        }
    }

    static int Run(string[] args) {
        ulong memory = ulong.Parse(args[0]);
        IntPtr parent = OpenProcess(0x100000 /* SYNCHRONIZE */, false, int.Parse(args[3]));
        Check(parent != IntPtr.Zero, "VS Code is gone");

        IntPtr job = CreateJobObject(IntPtr.Zero, null);
        Check(job != IntPtr.Zero, "no job");
        ExtendedLimits limits = new ExtendedLimits();
        // Kill on close, die on an unhandled exception instead of showing a dialog, count, time, memory.
        limits.Basic.LimitFlags = 0x2000 | 0x400 | 0x8 | 0x4 | 0x200;
        limits.Basic.PerJobUserTimeLimit = long.Parse(args[1]) * 10000000L;
        limits.Basic.ActiveProcessLimit = uint.Parse(args[2]) + 2; // this one, and a console host
        limits.JobMemoryLimit = new UIntPtr(memory);
        int size = Marshal.SizeOf(typeof(ExtendedLimits));
        Check(SetInformationJobObject(job, 9, ref limits, size), "no limits");
        // Children are born into the job, so there is no moment outside it.
        Check(AssignProcessToJobObject(job, GetCurrentProcess()), "not in the job");
        SetErrorMode(0x1 | 0x2 | 0x8000);

        string own = Environment.CommandLine;
        StringBuilder line = new StringBuilder(own.Substring(own.IndexOf(" -- ") + 4));
        StartupInfo si = new StartupInfo();
        si.cb = Marshal.SizeOf(typeof(StartupInfo));
        si.dwFlags = 0x100; // use these handles
        si.hStdInput = Std(-10);
        si.hStdOutput = Std(-11);
        si.hStdError = Std(-12);
        ProcessInfo pi;
        Check(CreateProcess(null, line, IntPtr.Zero, IntPtr.Zero, true, 0, IntPtr.Zero, null, ref si, out pi),
            "could not start the program");
        int first = WaitForMultipleObjects(2, new IntPtr[] { pi.hProcess, parent }, false, -1);
        if (first != 0) return 1;
        int code;
        GetExitCodeProcess(pi.hProcess, out code);
        if (code != 0 && QueryInformationJobObject(job, 9, ref limits, size, IntPtr.Zero)
            && limits.PeakJobMemoryUsed.ToUInt64() >= memory / 20 * 19) return OutOfMemory;
        return code;
    }
}
