#requires -Version 7.0
<#
.SYNOPSIS
Prompts for the Street View API key and saves or replaces it in Windows Credential Manager.
.DESCRIPTION
Run with .\scripts\Set-KaplanStreetViewKey.ps1. Dot-sourcing only loads the
credential helper used by Test-KaplanStreetView.ps1.
#>
param()

if (-not $IsWindows) { throw 'Windows Credential Manager requires Windows.' }

if (-not ('Kaplan.StreetViewKey' -as [type])) {
    Add-Type -ErrorAction Stop -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security;

namespace Kaplan {
    public static class StreetViewKey {
        public const string Target = "PoodooPrairie/GoogleStreetView";
        const uint Generic = 1, LocalMachine = 2;

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct Credential {
            public uint Flags, Type;
            public string TargetName, Comment;
            public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
            public uint BlobSize;
            public IntPtr Blob;
            public uint Persist, AttributeCount;
            public IntPtr Attributes;
            public string TargetAlias, UserName;
        }

        [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool CredWriteW(ref Credential credential, uint flags);
        [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern bool CredReadW(string target, uint type, uint flags, out IntPtr result);
        [DllImport("advapi32.dll")]
        static extern void CredFree(IntPtr buffer);

        public static void Save(SecureString key) {
            var credential = new Credential {
                Type = Generic, TargetName = Target, UserName = "StreetView",
                Persist = LocalMachine, BlobSize = checked((uint)key.Length * 2),
                Blob = Marshal.SecureStringToCoTaskMemUnicode(key)
            };
            try {
                if (key.Length == 0) throw new ArgumentException("The API key is empty.");
                for (int i = 0; i < key.Length; i++) {
                    if (char.IsWhiteSpace((char)Marshal.ReadInt16(credential.Blob, i * 2)))
                        throw new ArgumentException("Remove whitespace from the API key.");
                }
                if (!CredWriteW(ref credential, 0))
                    throw new Win32Exception(Marshal.GetLastWin32Error());
            } finally {
                Marshal.ZeroFreeCoTaskMemUnicode(credential.Blob);
            }
        }

        public static string Load() {
            IntPtr buffer;
            if (!CredReadW(Target, Generic, 0, out buffer)) {
                int error = Marshal.GetLastWin32Error();
                if (error == 1168) return null; // ERROR_NOT_FOUND
                throw new Win32Exception(error);
            }
            try {
                var credential = Marshal.PtrToStructure<Credential>(buffer);
                return Marshal.PtrToStringUni(credential.Blob, (int)credential.BlobSize / 2);
            } finally {
                CredFree(buffer);
            }
        }
    }
}
'@
}

if ($MyInvocation.InvocationName -eq '.') { return }

$ErrorActionPreference = 'Stop'
$key = Read-Host 'Google Street View Static API key' -AsSecureString
try {
    [Kaplan.StreetViewKey]::Save($key)
    Write-Output "Saved Windows generic credential $([Kaplan.StreetViewKey]::Target)."
} finally {
    $key.Dispose()
}
