# Fitur Forgot Password / Reset Password

## Ringkasan
Fitur ini memungkinkan pengguna untuk mereset password mereka jika lupa, melalui email verification menggunakan Supabase Auth.

## Komponen yang Ditambahkan

### 1. Backend API Endpoints

**File**: `apps/api/src/routes/auth.ts`

#### POST `/api/auth/forgot-password`
Mengirim email reset password ke user.

**Request Body**:
```json
{
  "email": "user@example.com"
}
```

**Response Success**:
```json
{
  "data": {
    "ok": true,
    "message": "Jika email terdaftar, kami telah mengirimkan tautan reset password ke email Anda."
  }
}
```

**Security**: Endpoint ini tidak akan mengungkapkan apakah email terdaftar atau tidak (untuk mencegah email enumeration attack).

#### POST `/api/auth/reset-password`
Mereset password dengan token yang valid.

**Headers**:
```
Authorization: Bearer {access_token_from_email_link}
```

**Request Body**:
```json
{
  "password": "newpassword123",
  "password_confirmation": "newpassword123"
}
```

**Response Success**:
```json
{
  "data": {
    "ok": true,
    "message": "Password berhasil direset. Silakan login dengan password baru Anda."
  }
}
```

### 2. Frontend Pages

#### Halaman Forgot Password
**URL**: `/forgot-password`
**File**: `apps/web/app/forgot-password/page.tsx`

Fitur:
- Form input email
- Validasi email format
- Menampilkan success message setelah email terkirim
- Link kembali ke halaman login
- Opsi kirim ulang email

#### Halaman Reset Password
**URL**: `/reset-password`
**File**: `apps/web/app/reset-password/page.tsx`

Fitur:
- Form input password baru dan konfirmasi
- Validasi password minimal 6 karakter
- Validasi password dan konfirmasi harus sama
- Toggle show/hide password
- Deteksi token invalid/expired
- Auto redirect ke login setelah berhasil
- Success message dengan countdown

#### Update Halaman Login
**File**: `apps/web/app/login/page.tsx`

Penambahan:
- Link "Lupa Password?" di atas form password
- Success message setelah reset password berhasil (`?reset=success`)

### 3. Schema Validation

**File**: `packages/shared/src/schemas.ts`

Ditambahkan 2 schema baru:

```typescript
// Schema untuk forgot password
export const forgotPasswordSchema = z.object({
  email: z.string().email('Format email tidak valid'),
});

// Schema untuk reset password
export const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
  password_confirmation: z.string().min(6, 'Konfirmasi kata sandi minimal 6 karakter'),
}).refine((data) => data.password === data.password_confirmation, {
  message: 'Kata sandi dan konfirmasi tidak cocok',
  path: ['password_confirmation'],
});
```

### 4. API Client Helper Functions

**File**: `apps/web/lib/api.ts`

Ditambahkan 2 fungsi helper:

```typescript
// Mengirim email reset password
export async function forgotPassword(email: string)

// Mereset password dengan token
export async function resetPassword(password: string)
```

## Flow User Journey

### Skenario: User Lupa Password

1. **User di halaman Login**
   - User klik link "Lupa Password?"
   - Diarahkan ke `/forgot-password`

2. **User di halaman Forgot Password**
   - User input email address
   - Klik "Kirim Tautan Reset"
   - Sistem mengirim email reset password via Supabase
   - Tampil success message: "Periksa Email Anda"

3. **User membuka Email**
   - User menerima email dari Supabase
   - Email berisi link reset password
   - Link format: `https://yourdomain.com/reset-password#access_token=xxx&type=recovery`

4. **User klik link di Email**
   - Browser membuka halaman `/reset-password`
   - Token otomatis terdeteksi dari URL hash
   - Tampil form input password baru

5. **User input Password Baru**
   - User input password baru (minimal 6 karakter)
   - User konfirmasi password
   - Klik "Reset Password"
   - Sistem update password via Supabase

6. **Redirect ke Login**
   - Tampil success message
   - Auto redirect ke `/login?reset=success` setelah 3 detik
   - Di halaman login tampil: "Password berhasil direset. Silakan masuk dengan password baru Anda."

7. **User Login dengan Password Baru**
   - User login menggunakan password yang baru saja dibuat
   - Berhasil masuk ke sistem

## Security Features

1. **Email Enumeration Prevention**: API tidak mengungkapkan apakah email terdaftar atau tidak
2. **Token Expiration**: Link reset password akan expire setelah 1 jam (default Supabase)
3. **One-time Token**: Token hanya bisa digunakan sekali
4. **Password Validation**: Minimal 6 karakter
5. **HTTPS Required**: Email link harus menggunakan HTTPS di production

## Konfigurasi Supabase

Pastikan konfigurasi email template di Supabase Dashboard:

1. Buka Supabase Dashboard
2. Pilih Project → Authentication → Email Templates
3. Edit template "Reset Password"
4. Pastikan redirect URL mengarah ke: `{{ .SiteURL }}/reset-password`

## Environment Variables

Pastikan variabel berikut sudah dikonfigurasi:

**Backend** (`apps/api/.env`):
```env
FRONTEND_URL=http://localhost:3000  # URL frontend untuk redirect
```

**Frontend** (`apps/web/.env.local`):
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Testing

### Manual Testing

1. **Test Forgot Password Flow**:
   - Buka `/login`
   - Klik "Lupa Password?"
   - Input email yang terdaftar
   - Check email inbox untuk link reset

2. **Test Reset Password Flow**:
   - Klik link dari email
   - Input password baru (< 6 karakter) → Harus error
   - Input password baru (≥ 6 karakter) → Berhasil
   - Coba login dengan password lama → Gagal
   - Login dengan password baru → Berhasil

3. **Test Error Cases**:
   - Input email tidak valid → Validasi error
   - Password tidak match dengan konfirmasi → Error
   - Gunakan link reset yang sudah expired → Token invalid error
   - Gunakan link reset yang sudah digunakan → Token invalid error

### API Testing dengan cURL

**Forgot Password**:
```bash
curl -X POST http://localhost:8787/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}'
```

**Reset Password** (perlu token dari email):
```bash
curl -X POST http://localhost:8787/api/auth/reset-password \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "password":"newpass123",
    "password_confirmation":"newpass123"
  }'
```

## Troubleshooting

### Email tidak terkirim
- Cek konfigurasi SMTP di Supabase Dashboard
- Pastikan email provider tidak memblokir
- Check spam folder

### Link reset tidak bekerja
- Pastikan `FRONTEND_URL` di backend sesuai dengan domain frontend
- Cek apakah Supabase email template sudah benar
- Pastikan token belum expired (default 1 jam)

### Error "Token tidak valid"
- Token sudah expired (> 1 jam)
- Token sudah digunakan sebelumnya
- User sudah mereset password melalui cara lain

## Maintenance

### Mengubah Token Expiration Time
Di Supabase Dashboard:
1. Settings → Authentication
2. Password Recovery Settings
3. Ubah "Password Recovery Token Expiry" (default: 3600 detik = 1 jam)

### Mengubah Email Template
Di Supabase Dashboard:
1. Authentication → Email Templates
2. Pilih "Reset Password"
3. Edit HTML/Text template sesuai kebutuhan

## Changelog

- **2024-09-02**: Implementasi awal fitur forgot password dan reset password
  - Backend API endpoints
  - Frontend pages
  - Schema validation
  - Helper functions
  - Documentation
