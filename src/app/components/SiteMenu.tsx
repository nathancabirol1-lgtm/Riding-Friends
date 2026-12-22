
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Home,
  UserRound,
  Users,
  Search,
  Bike,
  CalendarDays,
  MessageCircle,
  Settings,
  LogIn,
  UserPlus,
  LogOut,
  Zap,
  Map,
  Lightbulb,
  Bell,
  MessagesSquare
} from "lucide-react";
import { createClient } from "@/lib/supabase";

export default function SiteMenu() {
  const [ouvert, setOuvert] = useState(false);
  const [connecte, setConnecte] = useState(false);
  const [verifie, setVerifie] = useState(false);
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [messagesNonLus, setMessagesNonLus] = useState(0);
  const pathname = usePathname();

  useEffect(() => {
    let actif = true;
    const supabase = createClient();

    async function verifierConnexion() {
      if (!supabase) {
        if (actif) setVerifie(true);
        return;
      }

      const { data } = await supabase.auth.getUser();

      if (actif) {
        setConnecte(!!data.user);
        setVerifie(true);
      }
    }

    void verifierConnexion();

    const { data: listener } = supabase?.auth.onAuthStateChange(
      (_event, session) => {
        if (actif) {
          setConnecte(!!session?.user);
          if (!session?.user) setMessagesNonLus(0);
        }
      }
    ) ?? { data: { subscription: null } };

    return () => {
      actif = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setOuvert(false);
  }, [pathname]);

  useEffect(() => {
    if (!connecte) {
      setMessagesNonLus(0);
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    let actif = true;

    async function chargerMessagesNonLus() {
      const { data: userData } = await supabase!.auth.getUser();

      if (!userData.user || !actif) return;

      const { count, error } = await supabase!
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("is_read", false)
        .neq("sender_id", userData.user.id);

      if (!error && actif) {
        setMessagesNonLus(count || 0);
      }
    }

    void chargerMessagesNonLus();

    const interval = setInterval(() => {
      void chargerMessagesNonLus();
    }, 5000);

    return () => {
      actif = false;
      clearInterval(interval);
    };
  }, [connecte, pathname]);

  async function deconnexion() {
    if (deconnexionEnCours) return;

    setDeconnexionEnCours(true);

    const supabase = createClient();

    if (supabase) {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) {
        alert("Impossible de vérifier ton compte. Réessaie.");
        setDeconnexionEnCours(false);
        return;
      }

      if (userData.user) {
        const { error: locationError } = await supabase
          .from("rider_locations")
          .delete()
          .eq("user_id", userData.user.id);

        if (locationError) {
          alert(
            "Impossible de supprimer ta position de la carte. Vérifie ta connexion puis réessaie."
          );
          setDeconnexionEnCours(false);
          return;
        }
      }

      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        alert("La déconnexion a échoué. Réessaie.");
        setDeconnexionEnCours(false);
        return;
      }
    }

    setConnecte(false);
    setMessagesNonLus(0);
    setOuvert(false);
    window.location.href = "/connexion";
  }

  const liensPublics = [
    { href: "/", label: "Accueil", icon: Home },
    { href: "/carte", label: "Carte des riders", icon: Map },
    { href: "/balades", label: "Balades", icon: CalendarDays },
    { href: "/conseiller", label: "Conseiller", icon: Lightbulb },
    { href: "/communaute", label: "Communauté", icon: MessageCircle }
  ];

  const liensMembres = [
    { href: "/profil", label: "Mon profil", icon: UserRound },
    { href: "/amis", label: "Mes amis", icon: Users },
    { href: "/messages", label: "Messagerie", icon: MessagesSquare },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/communaute", label: "Communauté", icon: MessageCircle },
    { href: "/membres", label: "Trouver des riders", icon: Search },
    { href: "/garage", label: "Mon garage", icon: Bike },
    { href: "/parametres", label: "Paramètres", icon: Settings }
  ];

  return (
    <>
      <header className="rf-menu-bar">
        <Link href="/" className="brand" aria-label="Riding Friends, accueil">
          <span className="brand-mark"><Zap size={20} /></span>
          RIDING <b>FRIENDS</b>
        </Link>

        <button
          type="button"
          className="rf-menu-button"
          onClick={() => setOuvert(!ouvert)}
          aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={ouvert}
        >
          {ouvert ? <X size={27} /> : <Menu size={27} />}
        </button>
      </header>

      {ouvert && (
        <div
          className="rf-menu-overlay"
          onClick={() => setOuvert(false)}
        />
      )}

      <aside className={`rf-menu-panel ${ouvert ? "rf-menu-panel-open" : ""}`}>
        <div className="rf-menu-heading">
          <span>MENU RIDING FRIENDS</span>
          <button
            type="button"
            onClick={() => setOuvert(false)}
            aria-label="Fermer"
          >
            <X size={21} />
          </button>
        </div>

        <nav className="rf-menu-links">
          {liensPublics.map((lien) => {
            const Icon = lien.icon;
            return (
              <Link href={lien.href} key={lien.href}>
                <Icon size={19} />
                <span>{lien.label}</span>
              </Link>
            );
          })}

          {connecte && (
            <>
              <div className="rf-menu-separator">MON ESPACE</div>
              {liensMembres.map((lien) => {
                const Icon = lien.icon;
                const estMessagerie = lien.href === "/messages";

                return (
                  <Link href={lien.href} key={lien.href}>
                    <Icon size={19} />
                    <span>{lien.label}</span>

                    {estMessagerie && messagesNonLus > 0 && (
                      <span
                        style={{
                          marginLeft: "auto",
                          minWidth: 22,
                          height: 22,
                          padding: "0 6px",
                          borderRadius: 20,
                          background: "#ff3b55",
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: 800,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                      >
                        {messagesNonLus > 99 ? "99+" : messagesNonLus}
                      </span>
                    )}
                  </Link>
                );
              })}
            </>
          )}
        </nav>

        <div className="rf-menu-bottom">
          {verifie && (
            connecte ? (
              <button
                type="button"
                className="rf-menu-logout"
                onClick={deconnexion}
                disabled={deconnexionEnCours}
              >
                <LogOut size={18} />
                {deconnexionEnCours ? "Déconnexion..." : "Déconnexion"}
              </button>
            ) : (
              <>
                <Link href="/connexion" className="rf-menu-login">
                  <LogIn size={18} /> Connexion
                </Link>
                <Link href="/inscription" className="rf-menu-register">
                  <UserPlus size={18} /> Inscription
                </Link>
              </>
            )
          )}
        </div>
      </aside>
    </>
  );
}
