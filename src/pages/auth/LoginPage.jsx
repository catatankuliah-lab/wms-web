import { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import {
  AuthContext,
  getWrmsDashboardPath
} from "../../context/AuthContext";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Card } from "../../components/ui/card";
import api from "../../services/api";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { setUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        identifier: email,
        email,
        password
      });

      const resData = response.data || {};
      const payload = resData.data || {};
      const token = payload.token || resData.token || "";
      const userData = payload.user || {};

      if (!token) {
        throw new Error("Token autentikasi tidak ditemukan pada respons server.");
      }

      const id = userData.id || "";
      const name = userData.name || userData.username || userData.email || "";
      const username = userData.username || "";
      const userEmail = userData.email || email;
      const role = String(userData.role || "").trim().toUpperCase();
      const assignedComplexId = userData.assigned_complex_id || "";
      const assignedUnitId = userData.assigned_unit_id || "";

      localStorage.setItem("jwt_token", token);
      localStorage.setItem("user_role", role);
      localStorage.setItem("user_name", name);
      localStorage.setItem("user_username", username);
      localStorage.setItem("user_email", userEmail);
      if (id) localStorage.setItem("user_id", id);
      if (assignedComplexId) {
        localStorage.setItem("assigned_complex_id", assignedComplexId);
      } else {
        localStorage.removeItem("assigned_complex_id");
      }
      if (assignedUnitId) {
        localStorage.setItem("assigned_unit_id", assignedUnitId);
      } else {
        localStorage.removeItem("assigned_unit_id");
      }

      setUser({
        id,
        name,
        nama: name,
        username,
        email: userEmail,
        role,
        token,
        assigned_complex_id: assignedComplexId || null,
        assigned_unit_id: assignedUnitId || null
      });

      const targetPath = getWrmsDashboardPath(role);
      navigate(targetPath !== "/login" ? targetPath : "/super-admin/dashboard", {
        replace: true
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Gagal terhubung ke server."
      );
      console.error("Error login:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="h-screen w-full flex justify-center items-center bg-cover bg-center bg-no-repeat relative before:absolute before:inset-0 before:bg-black/10 dark:before:bg-black/60"
      style={{ backgroundImage: "url('/images/backgrounds/loginbg.png')" }}
    >
      <div className="md:min-w-[450px] min-w-max relative z-10">
        <Card className="p-8 border-none shadow-md">
          <div className="flex justify-center mb-5">
            <img
              src="/images/logos/logopetropacific.png"
              alt="Logo"
              className="h-15 md:h-17"
            />
          </div>
          {error && (
            <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 text-red-700 dark:text-red-400 p-4 mb-6 rounded">
              <p className="text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="text-l font-bold text-center mb-7">
              Welcome to WMS PT Petro Pacific
            </div>
            <div>
              <div className="mb-2 block">
                <label
                  htmlFor="username1"
                  className="font-medium text-sm text-gray-700 dark:text-gray-300"
                >
                  Email / Username
                </label>
              </div>
              <Input
                id="username1"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Masukkan email atau username Anda"
                required
              />
            </div>

            <div>
              <div className="mb-4 block">
                <label
                  htmlFor="password1"
                  className="font-medium text-sm text-gray-700 dark:text-gray-300"
                >
                  Password
                </label>
              </div>
              <Input
                id="password1"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password Anda"
                required
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full mt-5">
              {loading ? "Memproses..." : "Masuk"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}