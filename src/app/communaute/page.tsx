
"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Heart, MessageCircle, Camera, Trash2, Send, Users } from "lucide-react";
import { createClient } from "@/lib/supabase";

type Post = {
  id: string;
  user_id: string;
  content: string;
  image_url: string | null;
  created_at: string;
};

type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

type Like = {
  post_id: string;
  user_id: string;
};

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

export default function Communaute() {
  const supabase = createClient();

  const [userId, setUserId] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [likes, setLikes] = useState<Like[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const charger = useCallback(async () => {
    if (!supabase) {
      setError("Connexion Supabase indisponible.");
      setLoading(false);
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    const currentUser = userData.user?.id || "";
    setUserId(currentUser);

    const { data: postData, error: postError } = await supabase
      .from("community_posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (postError) {
      setError("Erreur de chargement : " + postError.message);
      setLoading(false);
      return;
    }

    const postList = (postData || []) as Post[];
    setPosts(postList);

    if (postList.length === 0) {
      setComments([]);
      setLikes([]);
      setProfiles([]);
      setLoading(false);
      return;
    }

    const postIds = postList.map((p) => p.id);

    const [commentResult, likeResult] = await Promise.all([
      supabase
        .from("community_comments")
        .select("*")
        .in("post_id", postIds)
        .order("created_at", { ascending: true }),
      supabase
        .from("community_likes")
        .select("post_id, user_id")
        .in("post_id", postIds),
    ]);

    const commentList = (commentResult.data || []) as Comment[];
    const likeList = (likeResult.data || []) as Like[];

    setComments(commentList);
    setLikes(likeList);

    const ids = Array.from(
      new Set([
        ...postList.map((p) => p.user_id),
        ...commentList.map((c) => c.user_id),
      ])
    );

    if (ids.length > 0) {
      const { data: profileData } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", ids);

      setProfiles((profileData || []) as Profile[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  function nomMembre(id: string) {
    const p = profiles.find((profile) => profile.id === id);
    return p?.display_name || p?.username || "Membre";
  }

  function avatarMembre(id: string) {
    return profiles.find((profile) => profile.id === id)?.avatar_url || "";
  }

  function choisirPhoto(file: File | undefined) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Choisis un fichier image.");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("La photo ne doit pas dépasser 8 Mo.");
      return;
    }

    setPhoto(file);
    setPreview(URL.createObjectURL(file));
    setError("");
  }

  async function publier(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!supabase) return;

    setError("");
    setMessage("");

    if (!userId) {
      setError("Connecte-toi pour publier.");
      return;
    }

    if (!content.trim() && !photo) {
      setError("Écris un message ou ajoute une photo.");
      return;
    }

    setSending(true);
    let imageUrl: string | null = null;

    if (photo) {
      const extension = photo.name.split(".").pop() || "jpg";
      const path = `${userId}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("community-photos")
        .upload(path, photo);

      if (uploadError) {
        setError("Impossible d'envoyer la photo : " + uploadError.message);
        setSending(false);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("community-photos")
        .getPublicUrl(path);

      imageUrl = urlData.publicUrl;
    }

    const { error: publishError } = await supabase
      .from("community_posts")
      .insert({
        user_id: userId,
        content: content.trim(),
        image_url: imageUrl,
      });

    if (publishError) {
      setError("Impossible de publier : " + publishError.message);
      setSending(false);
      return;
    }

    setContent("");
    setPhoto(null);
    setPreview("");
    setMessage("Ta publication est en ligne !");
    await charger();
    setSending(false);
  }

  async function aimer(postId: string) {
    if (!supabase || !userId) {
      setError("Connecte-toi pour aimer une publication.");
      return;
    }

    const dejaAime = likes.some(
      (like) => like.post_id === postId && like.user_id === userId
    );

    const result = dejaAime
      ? await supabase
          .from("community_likes")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", userId)
      : await supabase
          .from("community_likes")
          .insert({ post_id: postId, user_id: userId });

    if (result.error) {
      setError("Impossible de modifier le like : " + result.error.message);
      return;
    }

    await charger();
  }

  async function commenter(postId: string) {
    if (!supabase || !userId) {
      setError("Connecte-toi pour commenter.");
      return;
    }

    const text = (commentInputs[postId] || "").trim();
    if (!text) return;

    const { error: commentError } = await supabase
      .from("community_comments")
      .insert({
        post_id: postId,
        user_id: userId,
        content: text,
      });

    if (commentError) {
      setError("Impossible d'ajouter le commentaire : " + commentError.message);
      return;
    }

    setCommentInputs((old) => ({ ...old, [postId]: "" }));
    await charger();
  }

  async function supprimer(post: Post) {
    if (!supabase) return;

    if (!window.confirm("Supprimer définitivement cette publication ?")) {
      return;
    }

    if (post.image_url) {
      const marker = "/storage/v1/object/public/community-photos/";
      const index = post.image_url.indexOf(marker);

      if (index !== -1) {
        const path = decodeURIComponent(
          post.image_url.substring(index + marker.length)
        );

        await supabase.storage.from("community-photos").remove([path]);
      }
    }

    const { error: deleteError } = await supabase
      .from("community_posts")
      .delete()
      .eq("id", post.id)
      .eq("user_id", userId);

    if (deleteError) {
      setError("Impossible de supprimer : " + deleteError.message);
      return;
    }

    setMessage("Publication supprimée.");
    await charger();
  }

  function dateFr(value: string) {
    return new Date(value).toLocaleString("fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  }

  function afficherCommentaires(postId: string) {
    setExpanded((old) =>
      old.includes(postId)
        ? old.filter((id) => id !== postId)
        : [...old, postId]
    );
  }

  return (
    <main>
      <header className="topbar">
        <Link href="/" className="brand">
          ⚡ RIDING <b>FRIENDS</b>
        </Link>
        <Link href="/" className="button button-outline small">
          Accueil
        </Link>
      </header>

      <section className="simple-page">
        <div className="section-kicker">LE PLAISIR DE PARTAGER</div>
        <h1>
          La <span>communauté.</span>
        </h1>
        <p>
          Partage tes sorties, tes photos et tes conseils avec les autres
          conducteurs.
        </p>

        {error && <div className="notice">{error}</div>}
        {message && <div className="notice">{message}</div>}

        <form className="panel" onSubmit={publier}>
          <h3>Quoi de neuf sur la route ?</h3>

          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Raconte ta dernière balade, partage un conseil..."
            style={{ width: "100%", marginBottom: 14 }}
          />

          {preview && (
            <div style={{ marginBottom: 15 }}>
              <img
                src={preview}
                alt="Aperçu de la photo"
                style={{
                  maxWidth: "100%",
                  maxHeight: 300,
                  borderRadius: 12,
                  objectFit: "contain",
                }}
              />
              <button
                type="button"
                className="button button-outline small"
                onClick={() => {
                  setPhoto(null);
                  setPreview("");
                }}
              >
                Retirer la photo
              </button>
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <label className="button button-outline small">
              <Camera size={17} /> Ajouter une photo
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => choisirPhoto(e.target.files?.[0])}
              />
            </label>

            <button
              className="button button-green"
              disabled={sending}
              type="submit"
            >
              {sending ? "Publication..." : "Publier"}
            </button>
          </div>
        </form>

        <section style={{ marginTop: 35 }}>
          <h2>Le fil de la communauté</h2>

          {loading && <p>Chargement des publications...</p>}

          {!loading && posts.length === 0 && (
            <div className="panel">
              <Users color="#42f58a" size={30} />
              <h3>La communauté commence ici !</h3>
              <p>
                Aucune publication pour le moment. Partage la première avec
                les autres riders.
              </p>
            </div>
          )}

          <div style={{ display: "grid", gap: 20, marginTop: 20 }}>
            {posts.map((post) => {
              const postComments = comments.filter(
                (comment) => comment.post_id === post.id
              );

              const postLikes = likes.filter(
                (like) => like.post_id === post.id
              );

              const liked = postLikes.some(
                (like) => like.user_id === userId
              );

              return (
                <article className="panel" key={post.id}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      marginBottom: 15,
                    }}
                  >
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: "50%",
                        overflow: "hidden",
                        background: "#26332b",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {avatarMembre(post.user_id) ? (
                        <img
                          src={avatarMembre(post.user_id)}
                          alt=""
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                      ) : (
                        <Users color="#42f58a" />
                      )}
                    </div>

                    <div style={{ flex: 1 }}>
                      <b>{nomMembre(post.user_id)}</b>
                      <p style={{ margin: 0, fontSize: 12, color: "#9aa99f" }}>
                        {dateFr(post.created_at)}
                      </p>
                    </div>

                    {post.user_id === userId && (
                      <button
                        type="button"
                        className="button button-outline small"
                        onClick={() => supprimer(post)}
                        title="Supprimer la publication"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>

                  {post.content && (
                    <p style={{ whiteSpace: "pre-wrap" }}>{post.content}</p>
                  )}

                  {post.image_url && (
                    <img
                      src={post.image_url}
                      alt="Photo publiée par un membre"
                      style={{
                        width: "100%",
                        maxHeight: 450,
                        objectFit: "contain",
                        borderRadius: 12,
                        marginTop: 12,
                        background: "#080b09",
                      }}
                    />
                  )}

                  <div
                    style={{
                      display: "flex",
                      gap: 18,
                      marginTop: 18,
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      type="button"
                      className="button button-outline small"
                      onClick={() => aimer(post.id)}
                    >
                      <Heart
                        size={17}
                        fill={liked ? "#42f58a" : "none"}
                        color="#42f58a"
                      />
                      {postLikes.length} J'aime
                    </button>

                    <button
                      type="button"
                      className="button button-outline small"
                      onClick={() => afficherCommentaires(post.id)}
                    >
                      <MessageCircle size={17} />
                      {postComments.length} Commentaires
                    </button>
                  </div>

                  {expanded.includes(post.id) && (
                    <div style={{ marginTop: 18 }}>
                      <div style={{ display: "grid", gap: 12 }}>
                        {postComments.map((comment) => (
                          <div
                            key={comment.id}
                            style={{
                              padding: 12,
                              borderRadius: 10,
                              background: "#151d18",
                            }}
                          >
                            <b>{nomMembre(comment.user_id)}</b>
                            <p style={{ margin: "5px 0" }}>
                              {comment.content}
                            </p>
                            <span
                              style={{ fontSize: 11, color: "#9aa99f" }}
                            >
                              {dateFr(comment.created_at)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          marginTop: 14,
                        }}
                      >
                        <input
                          value={commentInputs[post.id] || ""}
                          onChange={(e) =>
                            setCommentInputs((old) => ({
                              ...old,
                              [post.id]: e.target.value,
                            }))
                          }
                          placeholder="Écris un commentaire..."
                          style={{ flex: 1, minWidth: 0 }}
                        />
                        <button
                          type="button"
                          className="button button-green"
                          onClick={() => commenter(post.id)}
                          title="Envoyer le commentaire"
                        >
                          <Send size={17} />
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </section>
    </main>
  );
}
