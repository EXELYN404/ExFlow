#!/usr/bin/env python3
"""Wraps the NDK clang for Lyn's runtime build.

Lyn adds `-I /usr/include/x86_64-linux-gnu` to every runtime compile, which pulls
host glibc headers into an Android build, and it links `-lssl -lcrypto` whenever
the host has libcurl. This shim drops the host include, points at the Android
libcurl/mbedTLS prefix, and swaps the OpenSSL libs for their mbedTLS equivalents.
"""
import os
import subprocess
import sys

HOST_INCLUDE = "/usr/include/x86_64-linux-gnu"
HOST_ONLY_LIBS = {"-lssl", "-lcrypto", "-lcurl", "-lpthread"}  # bionic keeps pthread inside libc
LINK_LIBS = ["-lcurl", "-lmbedtls", "-lmbedx509", "-lmbedcrypto", "-lz"]

real_cc = os.environ["EXFLOW_REAL_CC"]
deps = os.environ["EXFLOW_DEPS"]

args = sys.argv[1:]
cleaned = []
index = 0
while index < len(args):
    arg = args[index]
    if arg == "-I" and index + 1 < len(args) and args[index + 1] == HOST_INCLUDE:
        index += 2
        continue
    if arg in HOST_ONLY_LIBS:
        index += 1
        continue
    cleaned.append(arg)
    index += 1

command = [real_cc, f"-I{deps}/include", "-L" + deps + "/lib", *cleaned]
if "-c" not in cleaned:
    command.extend(LINK_LIBS)

sys.exit(subprocess.call(command))
