
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  MessageCircle,
  Users,
  Bike,
  Heart,
  Info,
  RefreshCw,
} from "lucide-react";

type Notification = {
  id: string;
  actor_id: string | null;
  type: string;
  title: string;
  message: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

function IconeNotification({ type }: { type: string }) {
  if (type === "friend_request") return <Users size={20} />;
  if (type === "message") return <MessageCircle size={20} />;
  if (type === "ride_invitation") return <Bike size={20} />;
  if (type === "like") return <Heart size={20} />;
  if (type === "comment") return <MessageCircle size={20} />;
  return <Info size={20} />;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  async function chargerNotifications() {
    const supabase = createClient();

    if (!supabase) {
      setErreur("Connexion à Supabase indisponible.");
      setChargement(false);
      return;
    }

    const { data: auth } = await supabase.auth.getUser();

    if (!auth.user) {
      window.location.href = "/connexion";
      return;
    }

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      setErreur("Impossible de charger les notifications : " + error.message);
    } else {
      setNotifications((data || []) as Notification[]);
      setErreur("");
    }

    setChargement(false);
  }

  async function marquerCommeLue(id: string) {
    const supabase = createClient();
    if (!supabase) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (error) {
      setErreur("Impossible de modifier la notification : " + error.message);
      return;
    }

    setNotifications((anciennes) =>
      anciennes.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      )
    );
  }

  async function toutMarquerCommeLu() {
    const supabase = createClient();
    if (!supabase) return;

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", auth.user.id)
      .eq("is_read", false);

    if (error) {
      setErreur("Impossible de modifier les notifications : " + error.message);
      return;
    }

    setNotifications((anciennes) =>
      anciennes.map((n) => ({ ...n, is_read: true }))
    );
  }

  useEffect(() => {
    chargerNotifications();
  }, []);

  const nonLues = notifications.filter((n) => !n.is_read).length;

  return (
    <main>
      <header className="topbar">
        <Link href="/espace-membre" className="brand">
          <span className="brand-mark"><Bell size={20} /></span>
          RIDING <b>FRIENDS</b>
        </Link>

        <Link href="/espace-membre" className="button button-outline small">
          <ArrowLeft size={15} /> Retour
        </Link>
      </header>

      <section className="simple-page">
        <div className="section-kicker">RESTE CONNECTÉ À TA COMMUNAUTÉ</div>
        <h1>Mes <span>notifications.</span></h1>
        <p>Retrouve ici les nouvelles de tes riders et de tes balades.</p>

        <div className="panel">
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 20
          }}>
            <div>
              <strong>{notifications.length} notification(s)</strong>
              <p style={{ margin: "5px 0 0", color: "#aaa" }}>
                {nonLues} non lue(s)
              </p>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="button button-outline small"
                onClick={chargerNotifications}
              >
                <RefreshCw size={15} /> Actualiser
              </button>

              {nonLues > 0 && (
                <button
                  type="button"
                  className="button button-green small"
                  onClick={toutMarquerCommeLu}
                >
                  <CheckCheck size={15} /> Tout lire
                </button>
              )}
            </div>
          </div>

          {chargement ? (
            <p>Chargement des notifications...</p>
          ) : erreur ? (
            <p className="notice">{erreur}</p>
          ) : notifications.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 10px" }}>
              <Bell size={42} style={{ color: "#888" }} />
              <h3>Aucune notification pour le moment</h3>
              <p>Les nouvelles de tes riders apparaîtront ici.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 14,
                    padding: 16,
                    borderRadius: 12,
                    background: notification.is_read ? "#171717" : "#1d2b20",
                    border: notification.is_read
                      ? "1px solid #333"
                      : "1px solid #397b45",
                  }}
                >
                  <div style={{
                    width: 42,
                    height: 42,
                    flexShrink: 0,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#263c2b",
                    color: "#65db7b"
                  }}>
                    <IconeNotification type={notification.type} />
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>{notification.title}</strong>

                    {notification.message && (
                      <p style={{ margin: "6px 0", color: "#bbb" }}>
                        {notification.message}
                      </p>
                    )}

                    <p style={{ margin: "6px 0", color: "#888", fontSize: 12 }}>
                      {new Date(notification.created_at).toLocaleString("fr-FR")}
                    </p>

                    <div style={{
                      display: "flex",
                      gap: 12,
                      alignItems: "center",
                      flexWrap: "wrap",
                      marginTop: 8
                    }}>
                      {notification.link && (
                        <Link
                          href={notification.link}
                          className="button button-outline small"
                        >
                          Voir
                        </Link>
                      )}

                      {!notification.is_read && (
                        <button
                          type="button"
                          className="button button-green small"
                          onClick={() => marquerCommeLue(notification.id)}
                        >
                          <Check size={14} /> Marquer comme lue
                        </button>
                      )}
                    </div>
                  </div>

                  {!notification.is_read && (
                    <span
                      title="Non lue"
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: "50%",
                        background: "#65db7b",
                        flexShrink: 0,
                        marginTop: 5
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
