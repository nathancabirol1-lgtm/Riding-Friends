
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Camera, ImagePlus, X, Send, User, Users, UserPlus,
  Pencil, LogOut, Check, Loader2, Mic, Square, Trash2, Reply,
  Smile, Play, Circle
} from "lucide-react";
import { createClient } from "@/lib/supabase";

type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  is_read?: boolean;
  message_type?: string;
  media_url?: string | null;
  audio_url?: string | null;
  reply_to?: string | null;
};

type Participant = {
  user_id: string;
  profile: Profile | null;
};

type Friend = Profile;

type Reaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
};

type Presence = {
  user_id: string;
  is_online: boolean;
  is_typing_in: string | null;
  last_seen: string;
  updated_at: string;
};

type PhotoPreview = {
  file: File;
  url: string;
};

const PHOTO_BUCKET = "message-photos";
const AUDIO_BUCKET = "message-audio";
const MAX_MEDIA_SIZE = 8 * 1024 * 1024;
const EMOJIS = ["❤️", "😂", "👍", "🔥", "😍", "😮", "👏", "😢"];

export default function ConversationPage() {
  const params = useParams();
  const router = useRouter();
  const conversationId = String(params.id);
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState("");
  const [monProfil, setMonProfil] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [amisDisponibles, setAmisDisponibles] = useState<Friend[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [presences, setPresences] = useState<Presence[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});

  const [conversationName, setConversationName] = useState("");
  const [isGroup, setIsGroup] = useState(false);
  const [createdBy, setCreatedBy] = useState("");

  const [texte, setTexte] = useState("");
  const [chargement, setChargement] = useState(true);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  const [showMembers, setShowMembers] = useState(false);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [showRename, setShowRename] = useState(false);
  const [nouveauNom, setNouveauNom] = useState("");
  const [membresSelectionnes, setMembresSelectionnes] = useState<string[]>([]);
  const [actionEnCours, setActionEnCours] = useState(false);

  const [photoApercu, setPhotoApercu] = useState<PhotoPreview | null>(null);
  const [imageAgrandie, setImageAgrandie] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const [repondreA, setRepondreA] = useState<Message | null>(null);
  const [reactionMenu, setReactionMenu] = useState<string | null>(null);

  const [enregistrement, setEnregistrement] = useState(false);
  const [audioPreview, setAudioPreview] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState("");
  const [audioDuree, setAudioDuree] = useState(0);

  const [typing, setTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const photoPreviewRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPreviewRef = useRef<string | null>(null);
  const audioStartRef = useRef<number>(0);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const estCreateur = Boolean(userId && createdBy === userId);

  const nomProfil = (profile: Profile | null | undefined) =>
    profile?.display_name || profile?.username || "Rider";

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const supprimerApercu = useCallback(() => {
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current);
      photoPreviewRef.current = null;
    }
    setPhotoApercu(null);
  }, []);

  const supprimerApercuAudio = useCallback(() => {
    if (audioPreviewRef.current) {
      URL.revokeObjectURL(audioPreviewRef.current);
      audioPreviewRef.current = null;
    }
    setAudioPreviewUrl("");
    setAudioPreview(null);
    setAudioDuree(0);
  }, []);

  const preparerPhoto = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setErreur("Le fichier sélectionné n'est pas une image.");
      return;
    }
    if (file.size > MAX_MEDIA_SIZE) {
      setErreur("La photo ne doit pas dépasser 8 Mo.");
      return;
    }
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
    const url = URL.createObjectURL(file);
    photoPreviewRef.current = url;
    setPhotoApercu({ file, url });
    setErreur("");
  }, []);

  const mettreAJourSaisie = useCallback(async (enCours: boolean) => {
    if (!supabase || !userId) return;

    await supabase.from("user_presence").upsert({
      user_id: userId,
      is_online: true,
      is_typing_in: enCours ? conversationId : null,
      last_seen: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  }, [supabase, userId, conversationId]);

  const chargerConversation = useCallback(async () => {
    if (!supabase) {
      setErreur("La connexion à la base de données est indisponible.");
      setChargement(false);
      return;
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError || !userData.user) {
      router.push("/connexion");
      return;
    }

    const currentUserId = userData.user.id;
    setUserId(currentUserId);

    const { data: conversation, error: conversationError } = await supabase
      .from("conversations")
      .select("id, name, is_group, created_by")
      .eq("id", conversationId)
      .single();

    if (conversationError || !conversation) {
      setErreur("Cette conversation est introuvable.");
      setChargement(false);
      return;
    }

    setIsGroup(Boolean(conversation.is_group));
    setConversationName(conversation.name || "");
    setCreatedBy(conversation.created_by || "");

    const { data: memberships, error: membershipError } = await supabase
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversationId);

    if (membershipError || !memberships) {
      setErreur("Impossible de charger les participants.");
      setChargement(false);
      return;
    }

    const memberIds = memberships.map((member) => member.user_id);

    if (!memberIds.includes(currentUserId)) {
      setErreur("Tu ne fais pas partie de cette conversation.");
      setChargement(false);
      return;
    }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", memberIds);

    const profilesList = (profiles || []) as Profile[];

    setMonProfil(
      profilesList.find((profile) => profile.id === currentUserId) || null
    );

    setParticipants(
      memberships
        .filter((member) => member.user_id !== currentUserId)
        .map((member) => ({
          user_id: member.user_id,
          profile:
            profilesList.find((profile) => profile.id === member.user_id) || null,
        }))
    );

    const { data: messagesData, error: messagesError } = await supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_id, content, created_at, is_read, message_type, media_url, audio_url, reply_to"
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (messagesError) {
      setErreur("Impossible de charger les messages : " + messagesError.message);
      setChargement(false);
      return;
    }

    const loadedMessages = (messagesData || []) as Message[];
    setMessages(loadedMessages);

    const { data: reactionData } = await supabase
      .from("message_reactions")
      .select("id, message_id, user_id, emoji")
      .in(
        "message_id",
        loadedMessages.map((message) => message.id).length
          ? loadedMessages.map((message) => message.id)
          : ["00000000-0000-0000-0000-000000000000"]
      );

    setReactions((reactionData || []) as Reaction[]);

    const { data: presenceData } = await supabase
      .from("user_presence")
      .select("user_id, is_online, is_typing_in, last_seen, updated_at")
      .in("user_id", memberIds);

    setPresences((presenceData || []) as Presence[]);

    const urls: Record<string, string> = {};

    await Promise.all(
      loadedMessages.map(async (message) => {
        const path =
          message.message_type === "image"
            ? message.media_url
            : message.message_type === "audio"
              ? message.audio_url
              : null;

        if (!path) return;

        const bucket =
          message.message_type === "image" ? PHOTO_BUCKET : AUDIO_BUCKET;

        const { data } = await supabase.storage
          .from(bucket)
          .createSignedUrl(path, 3600);

        if (data?.signedUrl) urls[message.id] = data.signedUrl;
      })
    );

    setMediaUrls((previous) => ({ ...previous, ...urls }));

    await supabase.rpc("mark_conversation_messages_read", {
      p_conversation_id: conversationId,
    });

    setChargement(false);
  }, [conversationId, router, supabase]);

  useEffect(() => {
    void chargerConversation();
  }, [chargerConversation]);

  useEffect(() => {
    const interval = setInterval(() => {
      void chargerConversation();
    }, 5000);
    return () => clearInterval(interval);
  }, [chargerConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!supabase || !userId) return;

    const actualiserPresence = async () => {
      await supabase.from("user_presence").upsert({
        user_id: userId,
        is_online: true,
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    };

    void actualiserPresence();
    const interval = setInterval(actualiserPresence, 20000);

    return () => {
      clearInterval(interval);
      void supabase.from("user_presence").upsert({
        user_id: userId,
        is_online: false,
        is_typing_in: null,
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    };
  }, [supabase, userId]);

  useEffect(() => {
    if (!cameraOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;

    const ouvrirCamera = async () => {
      setCameraLoading(true);
      setCameraError("");

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Caméra indisponible");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        cameraStreamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            "Impossible d'ouvrir la caméra. Vérifie les autorisations du navigateur."
          );
        }
      } finally {
        if (!cancelled) setCameraLoading(false);
      }
    };

    void ouvrirCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraOpen, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
      if (audioPreviewRef.current) URL.revokeObjectURL(audioPreviewRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, [stopCamera]);

  const chargerAmisDisponibles = async () => {
    if (!supabase || !userId) return;

    const { data: friendships } = await supabase
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

    const friendIds = (friendships || []).map((friendship) =>
      friendship.requester_id === userId
        ? friendship.addressee_id
        : friendship.requester_id
    );

    const existingIds = participants.map((participant) => participant.user_id);
    const availableIds = friendIds.filter(
      (id) => !existingIds.includes(id) && id !== userId
    );

    if (!availableIds.length) {
      setAmisDisponibles([]);
      return;
    }

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url")
      .in("id", availableIds);

    setAmisDisponibles((profiles || []) as Friend[]);
  };

  const notifierParticipants = async (content: string) => {
    if (!supabase) return;

    const recipientIds = participants.map((participant) => participant.user_id);
    if (!recipientIds.length) return;

    await supabase.from("notifications").insert(
      recipientIds.map((recipientId) => ({
        user_id: recipientId,
        actor_id: userId,
        type: "message",
        title: isGroup ? "Nouveau message dans un groupe" : "Nouveau message",
        message: isGroup
          ? `${nomProfil(monProfil)} : ${content}`
          : `${nomProfil(monProfil)} t'a envoyé un message.`,
        link: `/messages/${conversationId}`,
        is_read: false,
      }))
    );
  };

  const envoyerMessage = async () => {
    if (!supabase || !userId || !texte.trim() || envoiEnCours) return;

    setEnvoiEnCours(true);
    setErreur("");

    const { error: insertError } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: userId,
      content: texte.trim(),
      message_type: "text",
      reply_to: repondreA?.id || null,
    });

    if (insertError) {
      setErreur("Impossible d'envoyer le message : " + insertError.message);
      setEnvoiEnCours(false);
      return;
    }

    setTexte("");
    setRepondreA(null);
    await mettreAJourSaisie(false);
    await notifierParticipants("t'a envoyé un message.");
    await chargerConversation();
    setEnvoiEnCours(false);
  };

  const envoyerPhoto = async () => {
    if (!supabase || !userId || !photoApercu || envoiEnCours) return;

    setEnvoiEnCours(true);
    setErreur("");

    const file = photoApercu.file;
    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${conversationId}/${userId}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });

    if (uploadError) {
      setErreur("Impossible d'envoyer la photo : " + uploadError.message);
      setEnvoiEnCours(false);
      return;
    }

    const { error: insertError } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: userId,
      content: "Photo",
      message_type: "image",
      media_url: path,
      reply_to: repondreA?.id || null,
    });

    if (insertError) {
      setErreur("La photo a été téléversée, mais le message n'a pas été créé : " + insertError.message);
      setEnvoiEnCours(false);
      return;
    }

    supprimerApercu();
    setRepondreA(null);
    await notifierParticipants("t'a envoyé une photo.");
    await chargerConversation();
    setEnvoiEnCours(false);
  };

  const capturerPhoto = () => {
    const video = videoRef.current;

    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("La caméra n'est pas encore prête.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("Impossible de capturer la photo.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError("Impossible de créer la photo.");
        return;
      }

      preparerPhoto(
        new File([blob], `photo-${Date.now()}.jpg`, { type: "image/jpeg" })
      );
      setCameraOpen(false);
    }, "image/jpeg", 0.88);
  };

  const commencerSaisie = (value: string) => {
    setTexte(value);

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    void mettreAJourSaisie(Boolean(value.trim()));

    if (value.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        void mettreAJourSaisie(false);
      }, 4000);
    }
  };

  const commencerEnregistrement = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setErreur("L'enregistrement vocal n'est pas disponible sur ce navigateur.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );

      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;
      audioStartRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        stream.getTracks().forEach((track) => track.stop());

        if (blob.size > MAX_MEDIA_SIZE) {
          setErreur("Le message vocal dépasse la limite de 8 Mo.");
          setEnregistrement(false);
          return;
        }

        if (audioPreviewRef.current) URL.revokeObjectURL(audioPreviewRef.current);

        const url = URL.createObjectURL(blob);
        audioPreviewRef.current = url;
        setAudioPreview(blob);
        setAudioPreviewUrl(url);
        setAudioDuree(Math.max(1, Math.round((Date.now() - audioStartRef.current) / 1000)));
        setEnregistrement(false);
      };

      recorder.start();
      setEnregistrement(true);
      setErreur("");
    } catch {
      setErreur("Impossible d'accéder au microphone. Vérifie les autorisations.");
    }
  };

  const arreterEnregistrement = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const envoyerAudio = async () => {
    if (!supabase || !userId || !audioPreview || envoiEnCours) return;

    setEnvoiEnCours(true);
    setErreur("");

    const extension = audioPreview.type.includes("ogg") ? "ogg" : "webm";
    const path = `${conversationId}/${userId}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(AUDIO_BUCKET)
      .upload(path, audioPreview, {
        cacheControl: "3600",
        upsert: false,
        contentType: audioPreview.type || "audio/webm",
      });

    if (uploadError) {
      setErreur("Impossible d'envoyer le vocal : " + uploadError.message);
      setEnvoiEnCours(false);
      return;
    }

    const { error: insertError } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: userId,
      content: "Message vocal",
      message_type: "audio",
      audio_url: path,
      reply_to: repondreA?.id || null,
    });

    if (insertError) {
      setErreur("Le vocal a été téléversé, mais le message n'a pas été créé : " + insertError.message);
      setEnvoiEnCours(false);
      return;
    }

    supprimerApercuAudio();
    setRepondreA(null);
    await notifierParticipants("t'a envoyé un message vocal.");
    await chargerConversation();
    setEnvoiEnCours(false);
  };

  const supprimerMessage = async (message: Message) => {
    if (!supabase || message.sender_id !== userId) return;

    const confirmation = window.confirm(
      "Veux-tu vraiment supprimer ce message ? Cette action est définitive."
    );

    if (!confirmation) return;

    setActionEnCours(true);
    setErreur("");

    if (message.message_type === "image" && message.media_url) {
      const { error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .remove([message.media_url]);

      if (error) {
        setErreur("Impossible de supprimer la photo : " + error.message);
        setActionEnCours(false);
        return;
      }
    }

    if (message.message_type === "audio" && message.audio_url) {
      const { error } = await supabase.storage
        .from(AUDIO_BUCKET)
        .remove([message.audio_url]);

      if (error) {
        setErreur("Impossible de supprimer le vocal : " + error.message);
        setActionEnCours(false);
        return;
      }
    }

    const { error: deleteError } = await supabase
      .from("messages")
      .delete()
      .eq("id", message.id)
      .eq("sender_id", userId);

    if (deleteError) {
      setErreur("Impossible de supprimer le message : " + deleteError.message);
      setActionEnCours(false);
      return;
    }

    setMessages((previous) => previous.filter((item) => item.id !== message.id));
    setReactions((previous) => previous.filter((item) => item.message_id !== message.id));
    setActionEnCours(false);
  };

  const ajouterReaction = async (messageId: string, emoji: string) => {
    if (!supabase || !userId) return;

    const existing = reactions.find(
      (reaction) =>
        reaction.message_id === messageId && reaction.user_id === userId
    );

    if (existing?.emoji === emoji) {
      const { error } = await supabase
        .from("message_reactions")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", userId);

      if (!error) {
        setReactions((previous) => previous.filter((item) => item.id !== existing.id));
      }
    } else {
      const { data, error } = await supabase
        .from("message_reactions")
        .upsert(
          { message_id: messageId, user_id: userId, emoji },
          { onConflict: "message_id,user_id" }
        )
        .select("id, message_id, user_id, emoji")
        .single();

      if (!error && data) {
        setReactions((previous) => [
          ...previous.filter(
            (item) => !(item.message_id === messageId && item.user_id === userId)
          ),
          data as Reaction,
        ]);
      } else if (error) {
        setErreur("Impossible d'enregistrer la réaction : " + error.message);
      }
    }

    setReactionMenu(null);
  };

  const ajouterMembres = async () => {
    if (!supabase || !membresSelectionnes.length) return;

    setActionEnCours(true);
    setErreur("");

    const { error: rpcError } = await supabase.rpc("add_group_members", {
      p_conversation_id: conversationId,
      p_member_ids: membresSelectionnes,
    });

    if (rpcError) {
      setErreur("Impossible d'ajouter les membres : " + rpcError.message);
      setActionEnCours(false);
      return;
    }

    await supabase.from("notifications").insert(
      membresSelectionnes.map((memberId) => ({
        user_id: memberId,
        actor_id: userId,
        type: "group_invitation",
        title: "Invitation à un groupe",
        message: `Tu as été ajouté au groupe ${conversationName}.`,
        link: `/messages/${conversationId}`,
        is_read: false,
      }))
    );

    setShowAddMembers(false);
    setMembresSelectionnes([]);
    await chargerConversation();
    setActionEnCours(false);
  };

  const renommerGroupe = async () => {
    if (!supabase || nouveauNom.trim().length < 2) {
      setErreur("Le nom doit contenir au moins 2 caractères.");
      return;
    }

    setActionEnCours(true);

    const { error: rpcError } = await supabase.rpc(
      "rename_group_conversation",
      {
        p_conversation_id: conversationId,
        p_name: nouveauNom.trim(),
      }
    );

    if (rpcError) {
      setErreur("Impossible de renommer le groupe : " + rpcError.message);
      setActionEnCours(false);
      return;
    }

    setConversationName(nouveauNom.trim());
    setShowRename(false);
    setActionEnCours(false);
  };

  const quitterGroupe = async () => {
    if (!supabase) return;
    if (!window.confirm("Veux-tu vraiment quitter ce groupe ?")) return;

    setActionEnCours(true);

    const { error: rpcError } = await supabase.rpc(
      "leave_group_conversation",
      { p_conversation_id: conversationId }
    );

    if (rpcError) {
      setErreur("Impossible de quitter le groupe : " + rpcError.message);
      setActionEnCours(false);
      return;
    }

    router.push("/messages");
  };

  const afficherNomConversation = () => {
    if (isGroup) return conversationName || "Groupe";
    return nomProfil(participants[0]?.profile);
  };

  const dateMessage = (date: string) =>
    new Date(date).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const messageReference = (id: string | null | undefined) =>
    messages.find((message) => message.id === id);

  const presenceEnLigne = (id: string) => {
    const presence = presences.find((item) => item.user_id === id);
    if (!presence || !presence.is_online) return false;
    return Date.now() - new Date(presence.last_seen).getTime() < 60000;
  };

  const quelquUnEcrit = participants.some((participant) => {
    const presence = presences.find((item) => item.user_id === participant.user_id);
    return (
      presence?.is_typing_in === conversationId &&
      Date.now() - new Date(presence.updated_at).getTime() < 10000
    );
  });

  if (chargement) {
    return (
      <main className="page-container" style={{ padding: 30 }}>
        <p>Chargement de la conversation...</p>
      </main>
    );
  }

  return (
    <main
      className="page-container"
      style={{ maxWidth: 950, margin: "0 auto", padding: "25px 15px" }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
          flexWrap: "wrap",
        }}
      >
        <Link
          href="/messages"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            color: "inherit",
            textDecoration: "none",
          }}
        >
          <ArrowLeft size={20} />
          Retour aux conversations
        </Link>

        {isGroup && (
          <button onClick={() => setShowMembers(!showMembers)}>
            <Users size={18} /> Membres
          </button>
        )}
      </div>

      <section
        style={{
          background: "#101612",
          border: "1px solid #26332b",
          borderRadius: 14,
          padding: 18,
          marginBottom: 15,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: "50%",
              background: "#42f58a",
              color: "#080b09",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {isGroup ? <Users size={24} /> : <User size={24} />}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 21 }}>
              {afficherNomConversation()}
            </h1>
            <p style={{ margin: "4px 0 0", color: "#9aa99f", fontSize: 13 }}>
              {isGroup
                ? `${participants.length + 1} participants`
                : presenceEnLigne(participants[0]?.user_id || "")
                  ? "En ligne"
                  : "Hors ligne"}
            </p>
          </div>

          {isGroup && estCreateur && (
            <button
              onClick={() => {
                setNouveauNom(conversationName);
                setShowRename(!showRename);
              }}
              title="Renommer le groupe"
            >
              <Pencil size={17} />
            </button>
          )}
        </div>

        {showRename && (
          <div style={{ display: "flex", gap: 8, marginTop: 15 }}>
            <input
              value={nouveauNom}
              onChange={(event) => setNouveauNom(event.target.value)}
              placeholder="Nom du groupe"
              maxLength={60}
              style={{ flex: 1, minWidth: 0, padding: 10 }}
            />
            <button onClick={renommerGroupe} disabled={actionEnCours}>
              <Check size={18} />
            </button>
            <button onClick={() => setShowRename(false)}>
              <X size={18} />
            </button>
          </div>
        )}
      </section>

      {showMembers && isGroup && (
        <section
          style={{
            background: "#101612",
            border: "1px solid #26332b",
            borderRadius: 12,
            padding: 16,
            marginBottom: 15,
          }}
        >
          <h3 style={{ marginTop: 0 }}>Participants du groupe</h3>

          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {monProfil?.avatar_url ? (
                <img
                  src={monProfil.avatar_url}
                  alt=""
                  style={{ width: 35, height: 35, borderRadius: "50%", objectFit: "cover" }}
                />
              ) : <User size={25} />}
              <span>
                {nomProfil(monProfil)} (toi)
                {createdBy === userId ? " · Créateur" : ""}
              </span>
            </div>

            {participants.map((participant) => (
              <div
                key={participant.user_id}
                style={{ display: "flex", alignItems: "center", gap: 10 }}
              >
                {participant.profile?.avatar_url ? (
                  <img
                    src={participant.profile.avatar_url}
                    alt=""
                    style={{ width: 35, height: 35, borderRadius: "50%", objectFit: "cover" }}
                  />
                ) : <User size={25} />}
                <span style={{ flex: 1 }}>
                  {nomProfil(participant.profile)}
                  {participant.user_id === createdBy ? " · Créateur" : ""}
                </span>
                {presenceEnLigne(participant.user_id) && (
                  <span style={{ color: "#42f58a", fontSize: 12 }}>En ligne</span>
                )}
              </div>
            ))}
          </div>

          {estCreateur && (
            <button
              onClick={async () => {
                await chargerAmisDisponibles();
                setShowAddMembers(!showAddMembers);
              }}
              style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 15 }}
            >
              <UserPlus size={18} /> Ajouter des amis
            </button>
          )}

          {showAddMembers && estCreateur && (
            <div style={{ marginTop: 15 }}>
              <h4>Choisir les amis à ajouter</h4>
              {amisDisponibles.length === 0 && (
                <p style={{ color: "#9aa99f" }}>Aucun ami disponible à ajouter.</p>
              )}
              {amisDisponibles.map((friend) => (
                <label
                  key={friend.id}
                  style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", cursor: "pointer" }}
                >
                  <input
                    type="checkbox"
                    checked={membresSelectionnes.includes(friend.id)}
                    onChange={(event) => {
                      setMembresSelectionnes((previous) =>
                        event.target.checked
                          ? [...previous, friend.id]
                          : previous.filter((id) => id !== friend.id)
                      );
                    }}
                  />
                  {friend.display_name || friend.username || "Rider"}
                </label>
              ))}
              <button
                onClick={ajouterMembres}
                disabled={!membresSelectionnes.length || actionEnCours}
                style={{ marginTop: 10 }}
              >
                Ajouter les membres sélectionnés
              </button>
            </div>
          )}

          <button
            onClick={quitterGroupe}
            disabled={actionEnCours}
            style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 15 }}
          >
            <LogOut size={17} /> Quitter le groupe
          </button>
        </section>
      )}

      {erreur && (
        <div
          style={{
            padding: 12,
            background: "#3b1717",
            color: "#ffd6d6",
            borderRadius: 8,
            marginBottom: 12,
          }}
        >
          {erreur}
        </div>
      )}

      <section
        style={{
          background: "#101612",
          border: "1px solid #26332b",
          borderRadius: 14,
          padding: 15,
          minHeight: 350,
          maxHeight: "58vh",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {messages.length === 0 && (
          <p style={{ textAlign: "center", color: "#9aa99f", margin: "auto" }}>
            Aucun message pour le moment. Lance la conversation !
          </p>
        )}

        {messages.map((message) => {
          const estMoi = message.sender_id === userId;
          const profilExpediteur = estMoi
            ? monProfil
            : participants.find((participant) => participant.user_id === message.sender_id)?.profile;

          const messageCite = messageReference(message.reply_to);
          const reactionsMessage = reactions.filter((item) => item.message_id === message.id);

          return (
            <div
              key={message.id}
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: 8,
                justifyContent: estMoi ? "flex-end" : "flex-start",
              }}
            >
              {!estMoi && (
                profilExpediteur?.avatar_url ? (
                  <img
                    src={profilExpediteur.avatar_url}
                    alt=""
                    style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
                  />
                ) : (
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      background: "#26332b",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <User size={17} />
                  </div>
                )
              )}

              <div style={{ maxWidth: "82%", minWidth: 0 }}>
                <div
                  style={{
                    background: estMoi ? "#42f58a" : "#1a251e",
                    color: estMoi ? "#080b09" : "#f2f7f3",
                    padding: message.message_type === "image" ? 6 : "10px 13px",
                    borderRadius: 13,
                    overflowWrap: "anywhere",
                  }}
                >
                  {isGroup && (
                    <div style={{ fontSize: 12, fontWeight: 700, margin: "3px 7px 5px", opacity: 0.8 }}>
                      {estMoi ? "Toi" : nomProfil(profilExpediteur)}
                    </div>
                  )}

                  {messageCite && (
                    <div
                      style={{
                        padding: 7,
                        marginBottom: 8,
                        borderLeft: "3px solid #18c96b",
                        background: "rgba(0,0,0,0.12)",
                        borderRadius: 5,
                        fontSize: 12,
                      }}
                    >
                      <strong>{messageCite.sender_id === userId ? "Toi" : "Message cité"}</strong>
                      <div>{messageCite.message_type === "image" ? "📷 Photo" : messageCite.message_type === "audio" ? "🎤 Vocal" : messageCite.content}</div>
                    </div>
                  )}

                  {message.message_type === "image" ? (
                    mediaUrls[message.id] ? (
                      <img
                        src={mediaUrls[message.id]}
                        alt="Photo envoyée"
                        onClick={() => setImageAgrandie(mediaUrls[message.id])}
                        style={{
                          display: "block",
                          maxWidth: "100%",
                          maxHeight: 320,
                          borderRadius: 9,
                          objectFit: "contain",
                          cursor: "zoom-in",
                        }}
                      />
                    ) : <div style={{ padding: 15 }}>Chargement de la photo...</div>
                  ) : message.message_type === "audio" ? (
                    mediaUrls[message.id] ? (
                      <audio controls src={mediaUrls[message.id]} style={{ maxWidth: "100%" }} />
                    ) : <div>Chargement du vocal...</div>
                  ) : (
                    <div style={{ whiteSpace: "pre-wrap" }}>{message.content}</div>
                  )}

                  <div style={{ fontSize: 10, textAlign: "right", margin: "5px 5px 1px", opacity: 0.7 }}>
                    {dateMessage(message.created_at)}
                    {estMoi && message.is_read ? " · Lu" : ""}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 5, justifyContent: estMoi ? "flex-end" : "flex-start" }}>
                  {reactionsMessage.map((reaction) => (
                    <button
                      key={reaction.id}
                      onClick={() => void ajouterReaction(message.id, reaction.emoji)}
                      title={reaction.user_id === userId ? "Ta réaction" : "Réagir"}
                      style={{
                        padding: "3px 7px",
                        borderRadius: 20,
                        fontSize: 13,
                        border: reaction.user_id === userId ? "1px solid #42f58a" : "1px solid #536257",
                      }}
                    >
                      {reaction.emoji}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 5, marginTop: 4, flexWrap: "wrap", justifyContent: estMoi ? "flex-end" : "flex-start" }}>
                  <button
                    onClick={() => setRepondreA(message)}
                    title="Répondre"
                    style={{ padding: "5px 7px" }}
                  >
                    <Reply size={14} />
                  </button>
                  <button
                    onClick={() => setReactionMenu(reactionMenu === message.id ? null : message.id)}
                    title="Réagir"
                    style={{ padding: "5px 7px" }}
                  >
                    <Smile size={14} />
                  </button>
                  {estMoi && (
                    <button
                      onClick={() => void supprimerMessage(message)}
                      disabled={actionEnCours}
                      title="Supprimer mon message"
                      style={{ padding: "5px 7px" }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                {reactionMenu === message.id && (
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap", padding: 7, background: "#26332b", borderRadius: 9, marginTop: 5 }}>
                    {EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => void ajouterReaction(message.id, emoji)}
                        style={{ padding: "5px", fontSize: 20 }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </section>

      {quelquUnEcrit && (
        <p style={{ color: "#42f58a", fontSize: 13, margin: "9px 5px" }}>
          Quelqu'un est en train d'écrire...
        </p>
      )}

      {repondreA && (
        <div style={{ marginTop: 12, padding: 10, background: "#1a251e", borderRadius: 9, display: "flex", justifyContent: "space-between", gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <strong style={{ color: "#42f58a" }}>Réponse à un message</strong>
            <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {repondreA.message_type === "image" ? "📷 Photo" : repondreA.message_type === "audio" ? "🎤 Vocal" : repondreA.content}
            </div>
          </div>
          <button onClick={() => setRepondreA(null)}><X size={18} /></button>
        </div>
      )}

      {photoApercu && (
        <section style={{ marginTop: 15, padding: 14, background: "#101612", border: "1px solid #42f58a", borderRadius: 12 }}>
          <p style={{ marginTop: 0, fontWeight: 700 }}>Aperçu de la photo</p>
          <img
            src={photoApercu.url}
            alt="Aperçu avant envoi"
            style={{ display: "block", maxWidth: "100%", maxHeight: 300, objectFit: "contain", borderRadius: 8, marginBottom: 12 }}
          />
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button onClick={envoyerPhoto} disabled={envoiEnCours}>
              {envoiEnCours ? <Loader2 size={17} /> : <Send size={17} />} Envoyer la photo
            </button>
            <button onClick={supprimerApercu} disabled={envoiEnCours}>
              <X size={17} /> Annuler
            </button>
          </div>
        </section>
      )}

      {cameraOpen && (
        <section style={{ marginTop: 15, padding: 14, background: "#101612", border: "1px solid #42f58a", borderRadius: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <strong>Prendre une photo</strong>
            <button onClick={() => setCameraOpen(false)}><X size={19} /></button>
          </div>
          {cameraLoading && <p>Ouverture de la caméra...</p>}
          {cameraError && <p style={{ color: "#ff9c9c" }}>{cameraError}</p>}
          <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", maxHeight: 420, background: "#000", borderRadius: 9 }} />
          <button onClick={capturerPhoto} disabled={cameraLoading || Boolean(cameraError)} style={{ marginTop: 12 }}>
            <Camera size={18} /> Capturer la photo
          </button>
        </section>
      )}

      {audioPreviewUrl && audioPreview && (
        <section style={{ marginTop: 15, padding: 14, background: "#101612", border: "1px solid #42f58a", borderRadius: 12 }}>
          <strong>Aperçu du message vocal ({audioDuree} s)</strong>
          <audio controls src={audioPreviewUrl} style={{ display: "block", width: "100%", margin: "10px 0" }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button onClick={envoyerAudio} disabled={envoiEnCours}>
              {envoiEnCours ? <Loader2 size={17} /> : <Send size={17} />} Envoyer le vocal
            </button>
            <button onClick={supprimerApercuAudio} disabled={envoiEnCours}>
              <X size={17} /> Annuler
            </button>
          </div>
        </section>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: 15, alignItems: "flex-end" }}>
        <textarea
          value={texte}
          onChange={(event) => commencerSaisie(event.target.value)}
          placeholder="Écris ton message..."
          rows={2}
          disabled={envoiEnCours || Boolean(photoApercu) || Boolean(audioPreviewUrl)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void envoyerMessage();
            }
          }}
          style={{ flex: 1, minWidth: 0, resize: "vertical", padding: 12 }}
        />

        <button
          onClick={() => fileInputRef.current?.click()}
          title="Choisir une photo"
          disabled={envoiEnCours || Boolean(photoApercu) || Boolean(audioPreviewUrl)}
        >
          <ImagePlus size={19} />
        </button>

        <button
          onClick={() => {
            setCameraError("");
            setCameraOpen(true);
          }}
          title="Prendre une photo"
          disabled={envoiEnCours || Boolean(photoApercu) || Boolean(audioPreviewUrl)}
        >
          <Camera size={19} />
        </button>

        {!enregistrement ? (
          <button
            onClick={() => void commencerEnregistrement()}
            title="Enregistrer un message vocal"
            disabled={envoiEnCours || Boolean(photoApercu) || Boolean(audioPreviewUrl)}
          >
            <Mic size={19} />
          </button>
        ) : (
          <button onClick={arreterEnregistrement} title="Arrêter l'enregistrement">
            <Square size={19} />
          </button>
        )}

        <button
          onClick={() => void envoyerMessage()}
          disabled={!texte.trim() || envoiEnCours || Boolean(photoApercu) || Boolean(audioPreviewUrl)}
          title="Envoyer le message"
        >
          {envoiEnCours ? <Loader2 size={19} /> : <Send size={19} />}
        </button>
      </div>

      {enregistrement && (
        <p style={{ color: "#42f58a", fontSize: 13, marginTop: 8 }}>
          <Circle size={9} fill="#42f58a" /> Enregistrement en cours... Clique sur le carré pour terminer.
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) preparerPhoto(file);
          event.target.value = "";
        }}
      />

      {imageAgrandie && (
        <div
          onClick={() => setImageAgrandie(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            background: "rgba(0,0,0,0.92)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            cursor: "zoom-out",
          }}
        >
          <button
            onClick={() => setImageAgrandie(null)}
            style={{ position: "absolute", top: 20, right: 20, width: 42, height: 42 }}
            aria-label="Fermer la photo"
          >
            <X size={23} />
          </button>
          <img
            src={imageAgrandie}
            alt="Photo agrandie"
            onClick={(event) => event.stopPropagation()}
            style={{ maxWidth: "100%", maxHeight: "90vh", objectFit: "contain", borderRadius: 8, cursor: "default" }}
          />
        </div>
      )}
    </main>
  );
}
