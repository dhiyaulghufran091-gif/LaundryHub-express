
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://moqhujtoqqufyskyrstd.supabase.co";
const SUPABASE_KEY = "sb_publishable_N4dusVgsoW7kNBOGZLgzDg_2LBWJ6jq";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// REGISTRASI
const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const fullName = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        const message = document.getElementById("authMessage");
        const button = document.getElementById("registerButton");

        if (password !== confirmPassword) {
            message.textContent = "Konfirmasi password tidak cocok.";
            return;
        }

        button.disabled = true;
        message.textContent = "Sedang membuat akun...";

        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName,
                    phone: phone
                }
            }
        });

        button.disabled = false;

        if (error) {
            message.textContent = error.message;
            return;
        }

        if (data.session) {
            message.textContent = "Registrasi berhasil! Silakan login.";
        } else {
            message.textContent =
                "Registrasi berhasil. Silakan cek email untuk verifikasi akun.";
        }

        registerForm.reset();
    });
}

// LOGIN
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const message = document.getElementById("authMessage");
        const button = document.getElementById("loginButton");

        button.disabled = true;
        message.textContent = "Sedang masuk...";

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        button.disabled = false;

        if (error) {
            message.textContent = error.message;
            return;
        }

        message.textContent = "Login berhasil! Mengalihkan...";

        const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", data.user.id)
            .single();

        if (profile?.role === "admin") {
            window.location.href = "admin.html";
        } else {
            window.location.href = "dashboard.html";
        }
    });
}
