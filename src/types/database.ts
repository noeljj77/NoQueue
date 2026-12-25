export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      catalog_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string
          provider: string
          response: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          expires_at: string
          provider: string
          response: NonNullable<Json>
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string
          provider?: string
          response?: NonNullable<Json>
        }
        Relationships: []
      }
      client_errors: {
        Row: {
          created_at: string
          id: string
          message: string
          page: string
          user_id: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          page: string
          user_id?: string | null
          version: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          page?: string
          user_id?: string | null
          version?: string
        }
        Relationships: []
      }
      collection_items: {
        Row: {
          added_at: string
          collection_id: string
          is_cover: boolean
          media_item_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          collection_id: string
          is_cover?: boolean
          media_item_id: string
          position?: number
        }
        Update: {
          added_at?: string
          collection_id?: string
          is_cover?: boolean
          media_item_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: 'collection_items_collection_id_fkey'
            columns: ['collection_id']
            isOneToOne: false
            referencedRelation: 'custom_collections'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'collection_items_media_item_id_fkey'
            columns: ['media_item_id']
            isOneToOne: false
            referencedRelation: 'media_items'
            referencedColumns: ['id']
          },
        ]
      }
      custom_collections: {
        Row: {
          created_at: string
          description: string | null
          emoji: string | null
          id: string
          name: string
          position: number
          updated_at: string
          user_id: string
          visibility: Database['public']['Enums']['visibility']
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          name: string
          position?: number
          updated_at?: string
          user_id: string
          visibility?: Database['public']['Enums']['visibility']
        }
        Update: {
          created_at?: string
          description?: string | null
          emoji?: string | null
          id?: string
          name?: string
          position?: number
          updated_at?: string
          user_id?: string
          visibility?: Database['public']['Enums']['visibility']
        }
        Relationships: []
      }
      episode_progress: {
        Row: {
          episode_number: number
          first_watched_at: string
          id: string
          last_watched_at: string
          library_entry_id: string
          season_number: number
          times_watched: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          episode_number: number
          first_watched_at?: string
          id?: string
          last_watched_at?: string
          library_entry_id: string
          season_number: number
          times_watched?: number
          user_id: string
        }
        Update: {
          episode_number?: number
          first_watched_at?: string
          id?: string
          last_watched_at?: string
          library_entry_id?: string
          season_number?: number
          times_watched?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'episode_progress_library_entry_id_user_id_fkey'
            columns: ['library_entry_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'library_entries'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
          responded_at: string | null
          status: Database['public']['Enums']['follow_status']
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
          responded_at?: string | null
          status?: Database['public']['Enums']['follow_status']
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
          responded_at?: string | null
          status?: Database['public']['Enums']['follow_status']
        }
        Relationships: []
      }
      library_entries: {
        Row: {
          completed_at: string | null
          created_at: string
          current_episode_number: number | null
          current_season_number: number | null
          id: string
          is_favorite: boolean
          media_item_id: string
          rating: number | null
          review: string | null
          review_has_spoilers: boolean
          started_at: string | null
          status: Database['public']['Enums']['library_status']
          updated_at: string
          user_id: string
          visibility: Database['public']['Enums']['visibility']
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_episode_number?: number | null
          current_season_number?: number | null
          id?: string
          is_favorite?: boolean
          media_item_id: string
          rating?: number | null
          review?: string | null
          review_has_spoilers?: boolean
          started_at?: string | null
          status?: Database['public']['Enums']['library_status']
          updated_at?: string
          user_id: string
          visibility?: Database['public']['Enums']['visibility']
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_episode_number?: number | null
          current_season_number?: number | null
          id?: string
          is_favorite?: boolean
          media_item_id?: string
          rating?: number | null
          review?: string | null
          review_has_spoilers?: boolean
          started_at?: string | null
          status?: Database['public']['Enums']['library_status']
          updated_at?: string
          user_id?: string
          visibility?: Database['public']['Enums']['visibility']
        }
        Relationships: [
          {
            foreignKeyName: 'library_entries_media_item_id_fkey'
            columns: ['media_item_id']
            isOneToOne: false
            referencedRelation: 'media_items'
            referencedColumns: ['id']
          },
        ]
      }
      media_items: {
        Row: {
          backdrop_url: string | null
          category: Database['public']['Enums']['media_category']
          created_at: string
          created_by: string | null
          genres: string[]
          id: string
          is_manual: boolean
          kind: Database['public']['Enums']['media_kind']
          known_episode_count: number | null
          known_season_count: number | null
          metadata: NonNullable<Json>
          origin_countries: string[]
          original_language: string | null
          original_title: string | null
          overview: string | null
          poster_url: string | null
          release_date: string | null
          release_year: number | null
          runtime_minutes: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          backdrop_url?: string | null
          category?: Database['public']['Enums']['media_category']
          created_at?: string
          created_by?: string | null
          genres?: string[]
          id?: string
          is_manual?: boolean
          kind: Database['public']['Enums']['media_kind']
          known_episode_count?: number | null
          known_season_count?: number | null
          metadata?: NonNullable<Json>
          origin_countries?: string[]
          original_language?: string | null
          original_title?: string | null
          overview?: string | null
          poster_url?: string | null
          release_date?: string | null
          release_year?: number | null
          runtime_minutes?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          backdrop_url?: string | null
          category?: Database['public']['Enums']['media_category']
          created_at?: string
          created_by?: string | null
          genres?: string[]
          id?: string
          is_manual?: boolean
          kind?: Database['public']['Enums']['media_kind']
          known_episode_count?: number | null
          known_season_count?: number | null
          metadata?: NonNullable<Json>
          origin_countries?: string[]
          original_language?: string | null
          original_title?: string | null
          overview?: string | null
          poster_url?: string | null
          release_date?: string | null
          release_year?: number | null
          runtime_minutes?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      media_sources: {
        Row: {
          created_at: string
          external_url: string | null
          id: string
          media_item_id: string
          provider: string
          provider_item_id: string
          provider_media_type: string
          provider_metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_url?: string | null
          id?: string
          media_item_id: string
          provider: string
          provider_item_id: string
          provider_media_type: string
          provider_metadata?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          external_url?: string | null
          id?: string
          media_item_id?: string
          provider?: string
          provider_item_id?: string
          provider_media_type?: string
          provider_metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: 'media_sources_media_item_id_fkey'
            columns: ['media_item_id']
            isOneToOne: false
            referencedRelation: 'media_items'
            referencedColumns: ['id']
          },
        ]
      }
      profile_favorites: {
        Row: {
          created_at: string
          library_entry_id: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          library_entry_id: string
          position: number
          user_id: string
        }
        Update: {
          created_at?: string
          library_entry_id?: string
          position?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_favorites_library_entry_id_user_id_fkey'
            columns: ['library_entry_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'library_entries'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      profiles: {
        Row: {
          accent_theme: string
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: string
          is_set_up: boolean
          profile_layout: NonNullable<Json>
          profile_visibility: Database['public']['Enums']['profile_visibility']
          show_activity: boolean
          show_stats: boolean
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          accent_theme?: string
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          id: string
          is_set_up?: boolean
          profile_layout?: NonNullable<Json>
          profile_visibility?: Database['public']['Enums']['profile_visibility']
          show_activity?: boolean
          show_stats?: boolean
          updated_at?: string
          username: string
        }
        Update: {
          accent_theme?: string
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_set_up?: boolean
          profile_layout?: NonNullable<Json>
          profile_visibility?: Database['public']['Enums']['profile_visibility']
          show_activity?: boolean
          show_stats?: boolean
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      showcase_shelves: {
        Row: {
          name: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          name: string
          position: number
          user_id: string
        }
        Update: {
          name?: string
          position?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'showcase_shelves_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'showcases'
            referencedColumns: ['user_id']
          },
        ]
      }
      showcase_spines: {
        Row: {
          color: string
          face_out: boolean
          height: number
          lettering: string
          library_entry_id: string
          position: number
          shelf: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color: string
          face_out?: boolean
          height: number
          lettering: string
          library_entry_id: string
          position: number
          shelf: number
          user_id: string
        }
        Update: {
          color?: string
          face_out?: boolean
          height?: number
          lettering?: string
          library_entry_id?: string
          position?: number
          shelf?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'showcase_spines_library_entry_id_user_id_fkey'
            columns: ['library_entry_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'library_entries'
            referencedColumns: ['id', 'user_id']
          },
          {
            foreignKeyName: 'showcase_spines_user_id_shelf_fkey'
            columns: ['user_id', 'shelf']
            isOneToOne: false
            referencedRelation: 'showcase_shelves'
            referencedColumns: ['user_id', 'position']
          },
        ]
      }
      showcases: {
        Row: {
          link_enabled: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          link_enabled?: boolean
          user_id: string
        }
        Update: {
          link_enabled?: boolean
          user_id?: string
        }
        Relationships: []
      }
      usage_counters: {
        Row: {
          bucket: string
          used: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          used?: number
          user_id: string
          window_start: string
        }
        Update: {
          bucket?: string
          used?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          created_at: string
          default_entry_visibility: Database['public']['Enums']['visibility']
          ratings_enabled: boolean
          theme_mode: Database['public']['Enums']['theme_mode']
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_entry_visibility?: Database['public']['Enums']['visibility']
          ratings_enabled?: boolean
          theme_mode?: Database['public']['Enums']['theme_mode']
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_entry_visibility?: Database['public']['Enums']['visibility']
          ratings_enabled?: boolean
          theme_mode?: Database['public']['Enums']['theme_mode']
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          content_id: string | null
          content_type: string
          created_at: string
          id: string
          reason: string
          reported_user_id: string
          reporter_id: string
          status: Database['public']['Enums']['report_status']
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          content_type: string
          created_at?: string
          id?: string
          reason: string
          reported_user_id: string
          reporter_id: string
          status?: Database['public']['Enums']['report_status']
        }
        Update: {
          content_id?: string | null
          content_type?: string
          created_at?: string
          id?: string
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          status?: Database['public']['Enums']['report_status']
        }
        Relationships: []
      }
      watch_events: {
        Row: {
          created_at: string
          episode_number: number | null
          event_type: Database['public']['Enums']['watch_event_type']
          id: string
          is_rewatch: boolean
          library_entry_id: string
          note: string | null
          season_number: number | null
          undated: boolean
          user_id: string
          watched_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          episode_number?: number | null
          event_type: Database['public']['Enums']['watch_event_type']
          id?: string
          is_rewatch?: boolean
          library_entry_id: string
          note?: string | null
          season_number?: number | null
          undated?: boolean
          user_id: string
          watched_at?: string
        }
        Update: {
          created_at?: string
          episode_number?: number | null
          event_type?: Database['public']['Enums']['watch_event_type']
          id?: string
          is_rewatch?: boolean
          library_entry_id?: string
          note?: string | null
          season_number?: number | null
          undated?: boolean
          user_id?: string
          watched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'watch_events_library_entry_id_user_id_fkey'
            columns: ['library_entry_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'library_entries'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      awake: { Args: Record<PropertyKey, never>; Returns: boolean }
      find_profiles: {
        Args: { max_results?: number; search: string }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          profile_visibility: Database['public']['Enums']['profile_visibility']
          username: string
        }[]
      }
      get_admin_inbox: { Args: Record<PropertyKey, never>; Returns: Json }
      get_follow_list: {
        Args: { list: string; target: string }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          profile_visibility: Database['public']['Enums']['profile_visibility']
          since: string
          username: string
        }[]
      }
      get_my_blocks: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          blocked_at: string
          display_name: string
          id: string
          username: string
        }[]
      }
      get_my_follow_requests: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          direction: string
          display_name: string
          id: string
          profile_visibility: Database['public']['Enums']['profile_visibility']
          requested_at: string
          username: string
        }[]
      }
      get_my_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_profile_card: {
        Args: { target_username: string }
        Returns: {
          accent_theme: string
          avatar_url: string
          banner_url: string
          bio: string
          can_view: boolean
          display_name: string
          follow_status: Database['public']['Enums']['follow_status']
          followers_count: number
          following_count: number
          follows_me: boolean
          i_blocked: boolean
          id: string
          is_self: boolean
          profile_layout: Json
          profile_visibility: Database['public']['Enums']['profile_visibility']
          show_activity: boolean
          show_stats: boolean
          username: string
        }[]
      }
      get_profile_stats: { Args: { target: string }; Returns: Json }
      get_shared_entries: {
        Args: { target: string }
        Returns: {
          backdrop_url: string
          category: Database['public']['Enums']['media_category']
          current_episode_number: number
          current_season_number: number
          id: string
          is_favorite: boolean
          kind: Database['public']['Enums']['media_kind']
          known_episode_count: number
          media_item_id: string
          media_sources: Json
          original_language: string
          original_title: string
          poster_url: string
          rank: number
          release_year: number
          status: Database['public']['Enums']['library_status']
          title: string
          visibility: Database['public']['Enums']['visibility']
        }[]
      }
      get_showcase: { Args: { target_username: string }; Returns: Json }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_safe_image_url: { Args: { url: string }; Returns: boolean }
      jsonb_text_set_ok: { Args: { allowed: string[]; value: Json }; Returns: boolean }
      profile_layout_is_valid: { Args: { layout: Json }; Returns: boolean }
      purge_manual_titles: { Args: { target: string }; Returns: undefined }
      refresh_watch_group: {
        Args: {
          p_entry: string
          p_episode: number
          p_season: number
          p_type: Database['public']['Enums']['watch_event_type']
          p_user: string
        }
        Returns: undefined
      }
      reorder_collection_items: {
        Args: { media_ids: string[]; target_collection: string }
        Returns: undefined
      }
      reorder_collections: { Args: { collection_ids: string[] }; Returns: undefined }
      report_error: { Args: { message: string; page: string; version: string }; Returns: undefined }
      save_showcase: { Args: { shelves: Json }; Returns: undefined }
      set_collection_cover: {
        Args: { media_id?: string; target_collection: string }
        Returns: undefined
      }
      set_profile_favorites: { Args: { entry_ids: string[] }; Returns: undefined }
      set_report_status: { Args: { new_status: string; report: string }; Returns: undefined }
      save_entry: {
        Args: {
          changes: Json
          episodes?: number[]
          seasons?: number[]
          target_entry?: string
          target_media?: string
        }
        Returns: string
      }
      set_entries_visibility: {
        Args: {
          entry_ids: string[]
          new_visibility: Database['public']['Enums']['visibility']
        }
        Returns: number
      }
      set_watched_so_far: {
        Args: { episodes: number[]; seasons: number[]; target_entry: string }
        Returns: undefined
      }
      take_catalog_quota: {
        Args: { bucket_name: string; per_day: number; per_minute: number; target: string }
        Returns: boolean
      }
      username_available: { Args: { candidate: string }; Returns: boolean }
    }
    Enums: {
      follow_status: 'pending' | 'accepted'
      library_status: 'planned' | 'watching' | 'completed' | 'on_hold' | 'dropped'
      media_category: 'general' | 'anime'
      media_kind: 'movie' | 'series'
      profile_visibility: 'private' | 'public'
      report_status: 'open' | 'reviewed' | 'dismissed'
      theme_mode: 'dark' | 'light' | 'system'
      visibility: 'private' | 'followers' | 'public'
      watch_event_type: 'movie_watch' | 'episode_watch'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      follow_status: ['pending', 'accepted'],
      library_status: ['planned', 'watching', 'completed', 'on_hold', 'dropped'],
      media_category: ['general', 'anime'],
      media_kind: ['movie', 'series'],
      profile_visibility: ['private', 'public'],
      report_status: ['open', 'reviewed', 'dismissed'],
      theme_mode: ['dark', 'light', 'system'],
      visibility: ['private', 'followers', 'public'],
      watch_event_type: ['movie_watch', 'episode_watch'],
    },
  },
} as const
