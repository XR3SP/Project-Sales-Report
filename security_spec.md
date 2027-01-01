# Security Specification — Laporan Penjualan (Multi-Outlet & Admin-Only Formulas)

## 1. Data Invariants
1. **Default Deny**: Seluruh akses ke koleksi yang tidak dideklarasikan secara eksplisit ditolak.
2. **Email Verified Required**: Semua akses baca/tulis untuk akun non-anonim wajib memiliki `request.auth.token.email_verified == true`.
3. **Admin-Only Formula Isolation**: Dokumen `/appConfig/formulas` HANYA dapat dibaca dan ditulis oleh `isAdmin()`. Staf outlet tidak dapat membaca atau mengubah rumus baik melalui UI maupun panggilan API langsung.
4. **Bootstrapped Admin & Anti-Escalation**: Hanya email bootstrap terverifikasi (`etc.chotos@gmail.com`) atau UID yang terdaftar di `/admins/{uid}` yang dianggap Admin. Pengguna biasa dilarang menetapkan `role: 'admin'` atau `hasOutletAccess: true` saat membuat/memperbarui `/users/{uid}`.
5. **Master Gate Outlet Isolation**: Akses ke semua subkoleksi `/outlets/{outletId}/...` (laporan sales, halaman kustom, stocklist, stock opname, monitoring) HANYA diberikan kepada `isAdmin()` atau pengguna yang memiliki dokumen anggota aktif `/outlets/{outletId}/members/{request.auth.uid}` (dan dokumen parent `/outlets/{outletId}` ada). Pencabutan anggota langsung memutus seluruh akses.
6. **PII Isolation**: Dokumen `/users/{userId}` hanya boleh dibaca oleh pemilik (`userId == request.auth.uid`) atau `isAdmin()`. Daftar seluruh pengguna (`list`) hanya untuk `isAdmin()`.
7. **Strict Schema & No Shadow Fields**: Setiap `create` memvalidasi `hasAll` dan `hasOnly`; setiap `update` memanggil helper validasi lengkap serta membatasi perubahan field dengan `affectedKeys().hasOnly(...)`.
8. **Immutable Ownership & Timestamps**: Field `uid`, `outletId`, `ownerUid`, dan `createdAt` tidak boleh diubah setelah dibuat; timestamp wajib sama dengan `request.time`.

## 2. "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Signup**: User biasa membuat `/users/{uid}` dengan `{ role: "admin", hasOutletAccess: true }`.
2. **Privilege Escalation Update**: Staf memperbarui `/users/{uid}` dengan `{ role: "admin" }`.
3. **Spoofed Unverified Admin Email**: User dengan email `etc.chotos@gmail.com` tetapi `email_verified: false` mencoba membaca `/appConfig/formulas`.
4. **Staff Formula Read**: Staf terverifikasi mencoba `get /appConfig/formulas`.
5. **Staff Formula Write**: Staf terverifikasi mencoba `set /appConfig/formulas`.
6. **Cross-Outlet Read**: Staf `outlet_1` mencoba `list /outlets/outlet_2/salesEntries`.
7. **Cross-Outlet Create**: Staf `outlet_1` mencoba membuat dokumen di `/outlets/outlet_2/salesEntries/{id}`.
8. **Shadow Field Injection**: Staf `outlet_1` membuat `salesEntries/{id}` dengan field tambahan `{ isAdmin: true }`.
9. **Owner Spoofing**: Staf `outlet_1` membuat `salesEntries/{id}` dengan `ownerUid` milik user lain.
10. **ID Poisoning**: User mengirim document ID berisi karakter ilegal atau panjang > 128 karakter.
11. **Client Timestamp Tampering**: User mengirim `updatedAt` di masa lalu/depan (bukan `request.time`).
12. **PII Scraping**: Staf mencoba `get /users/{otherUid}` atau `list /users`.
