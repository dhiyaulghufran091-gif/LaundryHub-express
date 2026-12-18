
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://moqhujtoqqufyskyrstd.supabase.co";
const SUPABASE_KEY = "sb_publishable_N4dusVgsoW7kNBOGZLgzDg_2LBWJ6jq";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let services = [];

const rupiah = (number) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(number);

// CEK LOGIN PELANGGAN
async function checkCustomer() {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return false;
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", user.id)
        .single();

    if (profileError || !profile || profile.role !== "customer") {
        alert("Halaman ini khusus pelanggan.");
        window.location.href = "login.html";
        return false;
    }

    currentUser = user;

    document.getElementById("customerName").textContent =
        profile.full_name;

    return true;
}

// AMBIL LAYANAN
async function loadServices() {
    const { data, error } = await supabase
        .from("services")
        .select("id, name, price_per_kg")
        .eq("is_active", true)
        .order("id");

    const select = document.getElementById("service");

    if (error) {
        select.innerHTML = '<option value="">Gagal memuat layanan</option>';
        console.error(error);
        return;
    }

    services = data;

    select.innerHTML = '<option value="">Pilih layanan</option>';

    services.forEach(service => {
        const option = document.createElement("option");
        option.value = service.id;
        option.textContent =
            `${service.name} - ${rupiah(service.price_per_kg)}/kg`;

        select.appendChild(option);
    });
}

// HITUNG ESTIMASI HARGA
function calculatePrice() {
    const serviceId = document.getElementById("service").value;
    const weight = Number(document.getElementById("weight").value);

    const service = services.find(
        item => item.id === Number(serviceId)
    );

    const total = service && weight > 0
        ? service.price_per_kg * weight
        : 0;

    document.getElementById("totalPrice").textContent = rupiah(total);
}

document.getElementById("service").addEventListener("change", calculatePrice);
document.getElementById("weight").addEventListener("input", calculatePrice);

// BUAT PESANAN
document.getElementById("orderForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const serviceId = Number(document.getElementById("service").value);
    const weight = Number(document.getElementById("weight").value);
    const notes = document.getElementById("notes").value.trim();

    const message = document.getElementById("orderMessage");
    const button = document.getElementById("orderButton");

    if (!serviceId || !Number.isFinite(weight) || weight <= 0) {
        message.textContent = "Pilih layanan dan masukkan berat yang valid.";
        return;
    }

    button.disabled = true;
    message.textContent = "Sedang membuat pesanan...";

    const { error } = await supabase
        .from("orders")
        .insert({
            customer_id: currentUser.id,
            service_id: serviceId,
            weight_kg: weight,
            price_per_kg: 0,
            notes: notes || null
        });

    button.disabled = false;

    if (error) {
        message.textContent = "Gagal membuat pesanan: " + error.message;
        return;
    }

    message.textContent = "Pesanan berhasil dibuat!";
    document.getElementById("orderForm").reset();
    calculatePrice();

    await loadHistory();
});

// RIWAYAT PESANAN
async function loadHistory() {
    const { data, error } = await supabase
        .from("orders")
        .select(`
            created_at,
            weight_kg,
            total_price,
            status,
            payment_status,
            services(name)
        `)
        .eq("customer_id", currentUser.id)
        .order("created_at", { ascending: false });

    const table = document.getElementById("historyTable");

    if (error) {
        table.innerHTML = `
            <tr><td colspan="6">Gagal memuat riwayat: ${error.message}</td></tr>
        `;
        return;
    }

    if (!data.length) {
        table.innerHTML = `
            <tr><td colspan="6">Belum ada pesanan.</td></tr>
        `;
        return;
    }

    table.innerHTML = data.map(order => `
        <tr>
            <td>${new Date(order.created_at).toLocaleDateString("id-ID")}</td>
            <td>${order.services?.name ?? "-"}</td>
            <td>${order.weight_kg} kg</td>
            <td>${rupiah(order.total_price)}</td>
            <td>${order.status}</td>
            <td>${order.payment_status}</td>
        </tr>
    `).join("");
}

// LOGOUT
document.getElementById("logoutButton").addEventListener("click", async () => {
    await supabase.auth.signOut();
    window.location.href = "login.html";
});

// JALANKAN DASHBOARD
const isCustomer = await checkCustomer();

if (isCustomer) {
    await loadServices();
    await loadHistory();
}
