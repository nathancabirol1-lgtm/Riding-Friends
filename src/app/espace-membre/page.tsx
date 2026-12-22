
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";
import {
  UserRound,
  Map,
  Users,
  Bike,
  Settings,
  LogOut,
  Zap,
  CalendarDays,
  UserPlus,
} from "lucide-react";

export default function EspaceMembre() {
  const [pseudo, setPseudo] = useState("Rider");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function chargerProfil() {
      const supabase = createClient();

      if (!supabase) {
        setLoading(false);
        return;
      }

      const { data } = await supabase.auth.getUser();

      if (data.user) {
        setPseudo(
          data.user.user_metadata?.username ||
          data.user.email?.split("@")[0] ||
          "Rider"
        );
      }

      setLoading(false);
    }

    chargerProfil();
  }, []);

  async function deconnexion() {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    window.location.href = "/connexion";
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand">
          <span className="brand-mark"><Zap size={20} /></span>
          RIDING <b>FRIENDS</b>
        </Link>
        <button className="button button-outline small" onClick={deconnexion}>
          <LogOut size={15} /> Déconnexion
        </button>
      </header>

      <section className="simple-page">
        <div className="section-kicker">TON ESPACE PERSONNEL</div>
        <h1>Bienvenue, <span>{loading ? "..." : pseudo} !</span></h1>
        <p>La route est meilleure ensemble.</p>

        <div className="features-grid">
          <Link href="/profil" className="panel">
            <UserRound size={28} />
            <h2>Mon profil</h2>
            <p>Gère tes informations et ton garage.</p>
          </Link>

          <Link href="/amis" className="panel">
            <UserPlus size={28} />
            <h2>Mes amis</h2>
            <p>Retrouve tes amis et tes demandes.</p>
          </Link>

          <Link href="/carte" className="panel">
            <Map size={28} />
            <h2>Carte des riders</h2>
            <p>Découvre les riders autour de toi.</p>
          </Link>

          <Link href="/balades" className="panel">
            <CalendarDays size={28} />
            <h2>Mes balades</h2>
            <p>Organise et rejoins des sorties.</p>
          </Link>

          <Link href="/communaute" className="panel">
            <Users size={28} />
            <h2>Communauté</h2>
            <p>Retrouve les autres passionnés.</p>
          </Link>

          <Link href="/garage" className="panel">
            <Bike size={28} />
            <h2>Mon garage</h2>
            <p>Présente tes différentes trottinettes.</p>
          </Link>

          <Link href="/parametres" className="panel">
            <Settings size={28} />
            <h2>Paramètres</h2>
            <p>Gère ton compte et ta confidentialité.</p>
          </Link>
        </div>
      </section>
    </main>
  );
}
