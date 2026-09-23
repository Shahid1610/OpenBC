export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_client_id: string | null
          actor_type: Database["public"]["Enums"]["actor_type"]
          actor_user_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json
          organization_id: string | null
          project_id: string | null
        }
        Insert: {
          action: string
          actor_client_id?: string | null
          actor_type?: Database["public"]["Enums"]["actor_type"]
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json
          organization_id?: string | null
          project_id?: string | null
        }
        Update: {
          action?: string
          actor_client_id?: string | null
          actor_type?: Database["public"]["Enums"]["actor_type"]
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json
          organization_id?: string | null
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_client_id_fkey"
            columns: ["actor_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      change_orders: {
        Row: {
          client_id: string | null
          client_response:
            | Database["public"]["Enums"]["change_order_response"]
            | null
          cost_impact: number | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          project_id: string
          responded_at: string | null
          response_notes: string | null
          schedule_impact_days: number | null
          status: Database["public"]["Enums"]["change_order_status"]
          title: string
          updated_at: string
        }
        Insert: {
          client_id?: string | null
          client_response?:
            | Database["public"]["Enums"]["change_order_response"]
            | null
          cost_impact?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          project_id: string
          responded_at?: string | null
          response_notes?: string | null
          schedule_impact_days?: number | null
          status?: Database["public"]["Enums"]["change_order_status"]
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          client_response?:
            | Database["public"]["Enums"]["change_order_response"]
            | null
          cost_impact?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          project_id?: string
          responded_at?: string | null
          response_notes?: string | null
          schedule_impact_days?: number | null
          status?: Database["public"]["Enums"]["change_order_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "change_orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_orders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_access_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          last_used_at: string | null
          project_client_id: string
          status: Database["public"]["Enums"]["token_status"]
          token_hash: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          last_used_at?: string | null
          project_client_id: string
          status?: Database["public"]["Enums"]["token_status"]
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          last_used_at?: string | null
          project_client_id?: string
          status?: Database["public"]["Enums"]["token_status"]
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_access_tokens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_access_tokens_project_client_id_fkey"
            columns: ["project_client_id"]
            isOneToOne: false
            referencedRelation: "project_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_sessions: {
        Row: {
          client_id: string
          created_at: string
          expires_at: string
          id: string
          project_id: string
          revoked_at: string | null
          user_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          expires_at: string
          id?: string
          project_id: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          project_id?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_sessions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_sessions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          company: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          organization_id: string
          phone: string | null
          status: Database["public"]["Enums"]["client_status"]
          updated_at: string
        }
        Insert: {
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          organization_id: string
          phone?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          organization_id?: string
          phone?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      decision_options: {
        Row: {
          decision_id: string
          description: string | null
          id: string
          label: string
          price_impact: number | null
          schedule_impact_days: number | null
          sequence: number
        }
        Insert: {
          decision_id: string
          description?: string | null
          id?: string
          label: string
          price_impact?: number | null
          schedule_impact_days?: number | null
          sequence?: number
        }
        Update: {
          decision_id?: string
          description?: string | null
          id?: string
          label?: string
          price_impact?: number | null
          schedule_impact_days?: number | null
          sequence?: number
        }
        Relationships: [
          {
            foreignKeyName: "decision_options_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id"]
          },
        ]
      }
      decision_responses: {
        Row: {
          decision_id: string
          id: string
          responded_at: string
          responded_by_client_id: string
          response_notes: string | null
          selected_option_id: string | null
        }
        Insert: {
          decision_id: string
          id?: string
          responded_at?: string
          responded_by_client_id: string
          response_notes?: string | null
          selected_option_id?: string | null
        }
        Update: {
          decision_id?: string
          id?: string
          responded_at?: string
          responded_by_client_id?: string
          response_notes?: string | null
          selected_option_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "decision_responses_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: false
            referencedRelation: "decisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decision_responses_responded_by_client_id_fkey"
            columns: ["responded_by_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decision_responses_selected_option_id_fkey"
            columns: ["selected_option_id"]
            isOneToOne: false
            referencedRelation: "decision_options"
            referencedColumns: ["id"]
          },
        ]
      }
      decisions: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          project_id: string
          status: Database["public"]["Enums"]["decision_status"]
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          project_id: string
          status?: Database["public"]["Enums"]["decision_status"]
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          project_id?: string
          status?: Database["public"]["Enums"]["decision_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "decisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "decisions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          category: Database["public"]["Enums"]["document_category"]
          created_at: string
          file_name: string
          id: string
          project_id: string
          published_at: string | null
          published_by: string | null
          status: Database["public"]["Enums"]["document_status"]
          storage_path: string
          updated_at: string
          uploaded_by: string | null
          version: number
        }
        Insert: {
          category?: Database["public"]["Enums"]["document_category"]
          created_at?: string
          file_name: string
          id?: string
          project_id: string
          published_at?: string | null
          published_by?: string | null
          status?: Database["public"]["Enums"]["document_status"]
          storage_path: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
        }
        Update: {
          category?: Database["public"]["Enums"]["document_category"]
          created_at?: string
          file_name?: string
          id?: string
          project_id?: string
          published_at?: string | null
          published_by?: string | null
          status?: Database["public"]["Enums"]["document_status"]
          storage_path?: string
          updated_at?: string
          uploaded_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      issues: {
        Row: {
          assignee_id: string | null
          client_visible: boolean
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          priority: Database["public"]["Enums"]["priority_level"]
          project_id: string
          reporter_id: string | null
          resolution_notes: string | null
          status: Database["public"]["Enums"]["issue_status"]
          title: string
          updated_at: string
        }
        Insert: {
          assignee_id?: string | null
          client_visible?: boolean
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["priority_level"]
          project_id: string
          reporter_id?: string | null
          resolution_notes?: string | null
          status?: Database["public"]["Enums"]["issue_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          client_visible?: boolean
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["priority_level"]
          project_id?: string
          reporter_id?: string | null
          resolution_notes?: string | null
          status?: Database["public"]["Enums"]["issue_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "issues_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media: {
        Row: {
          caption: string | null
          captured_at: string | null
          created_at: string
          file_name: string
          hidden_from_client: boolean
          id: string
          latitude: number | null
          longitude: number | null
          mime_type: string | null
          project_id: string
          related_entity_id: string | null
          related_entity_type: Database["public"]["Enums"]["media_entity_type"]
          storage_path: string
          uploaded_by: string | null
          visibility: Database["public"]["Enums"]["visibility_state"]
        }
        Insert: {
          caption?: string | null
          captured_at?: string | null
          created_at?: string
          file_name: string
          hidden_from_client?: boolean
          id?: string
          latitude?: number | null
          longitude?: number | null
          mime_type?: string | null
          project_id: string
          related_entity_id?: string | null
          related_entity_type: Database["public"]["Enums"]["media_entity_type"]
          storage_path: string
          uploaded_by?: string | null
          visibility?: Database["public"]["Enums"]["visibility_state"]
        }
        Update: {
          caption?: string | null
          captured_at?: string | null
          created_at?: string
          file_name?: string
          hidden_from_client?: boolean
          id?: string
          latitude?: number | null
          longitude?: number | null
          mime_type?: string | null
          project_id?: string
          related_entity_id?: string | null
          related_entity_type?: Database["public"]["Enums"]["media_entity_type"]
          storage_path?: string
          uploaded_by?: string | null
          visibility?: Database["public"]["Enums"]["visibility_state"]
        }
        Relationships: [
          {
            foreignKeyName: "media_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_documents: {
        Row: {
          created_at: string
          file_size: number | null
          id: string
          mime_type: string | null
          name: string
          project_id: string
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          name: string
          project_id: string
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          name?: string
          project_id?: string
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_folders: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          project_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          project_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_folders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_folders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      media_photos: {
        Row: {
          caption: string | null
          compressed_size: number | null
          created_at: string
          folder_id: string | null
          height: number | null
          id: string
          mime_type: string | null
          original_size: number | null
          project_id: string
          storage_path: string
          uploaded_by: string | null
          width: number | null
        }
        Insert: {
          caption?: string | null
          compressed_size?: number | null
          created_at?: string
          folder_id?: string | null
          height?: number | null
          id?: string
          mime_type?: string | null
          original_size?: number | null
          project_id: string
          storage_path: string
          uploaded_by?: string | null
          width?: number | null
        }
        Update: {
          caption?: string | null
          compressed_size?: number | null
          created_at?: string
          folder_id?: string | null
          height?: number | null
          id?: string
          mime_type?: string | null
          original_size?: number | null
          project_id?: string
          storage_path?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_photos_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "media_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_photos_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_photos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      milestones: {
        Row: {
          completion_date: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          phase_id: string
          progress: number
          project_id: string
          sequence: number
          start_date: string | null
          status: Database["public"]["Enums"]["milestone_status"]
          target_date: string | null
          updated_at: string
          weight: number
        }
        Insert: {
          completion_date?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          phase_id: string
          progress?: number
          project_id: string
          sequence?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["milestone_status"]
          target_date?: string | null
          updated_at?: string
          weight?: number
        }
        Update: {
          completion_date?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          phase_id?: string
          progress?: number
          project_id?: string
          sequence?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["milestone_status"]
          target_date?: string | null
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "milestones_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          organization_id: string
          project_id: string | null
          read_at: string | null
          recipient_client_id: string | null
          recipient_type: Database["public"]["Enums"]["notification_recipient_type"]
          recipient_user_id: string | null
          related_entity_id: string | null
          related_entity_type: string | null
          title: string
          type: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          organization_id: string
          project_id?: string | null
          read_at?: string | null
          recipient_client_id?: string | null
          recipient_type: Database["public"]["Enums"]["notification_recipient_type"]
          recipient_user_id?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          project_id?: string | null
          read_at?: string | null
          recipient_client_id?: string | null
          recipient_type?: Database["public"]["Enums"]["notification_recipient_type"]
          recipient_user_id?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_client_id_fkey"
            columns: ["recipient_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_features: {
        Row: {
          change_orders: boolean
          client_decisions: boolean
          documents: boolean
          organization_id: string
          payments: boolean
          site_updates: boolean
          updated_at: string
        }
        Insert: {
          change_orders?: boolean
          client_decisions?: boolean
          documents?: boolean
          organization_id: string
          payments?: boolean
          site_updates?: boolean
          updated_at?: string
        }
        Update: {
          change_orders?: boolean
          client_decisions?: boolean
          documents?: boolean
          organization_id?: string
          payments?: boolean
          site_updates?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_features_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          status: Database["public"]["Enums"]["client_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          status?: Database["public"]["Enums"]["client_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          status?: Database["public"]["Enums"]["client_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_payments: {
        Row: {
          amount: number
          billing_period_end: string
          billing_period_start: string
          created_at: string
          due_date: string
          grace_until: string
          id: string
          organization_id: string
          paid_at: string | null
          payment_proof_url: string | null
          payment_reference: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount?: number
          billing_period_end: string
          billing_period_start: string
          created_at?: string
          due_date: string
          grace_until: string
          id?: string
          organization_id: string
          paid_at?: string | null
          payment_proof_url?: string | null
          payment_reference?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          billing_period_end?: string
          billing_period_start?: string
          created_at?: string
          due_date?: string
          grace_until?: string
          id?: string
          organization_id?: string
          paid_at?: string | null
          payment_proof_url?: string | null
          payment_reference?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_payments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          branding: Json
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          name: string
          status: Database["public"]["Enums"]["org_status"]
          updated_at: string
        }
        Insert: {
          branding?: Json
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          name: string
          status?: Database["public"]["Enums"]["org_status"]
          updated_at?: string
        }
        Update: {
          branding?: Json
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          name?: string
          status?: Database["public"]["Enums"]["org_status"]
          updated_at?: string
        }
        Relationships: []
      }
      phases: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          project_id: string
          sequence: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          project_id: string
          sequence?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          project_id?: string
          sequence?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "phases_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          is_super_admin: boolean
          phone: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          is_super_admin?: boolean
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_super_admin?: boolean
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      project_clients: {
        Row: {
          access_status: Database["public"]["Enums"]["project_client_access_status"]
          client_id: string
          created_at: string
          id: string
          project_id: string
        }
        Insert: {
          access_status?: Database["public"]["Enums"]["project_client_access_status"]
          client_id: string
          created_at?: string
          id?: string
          project_id: string
        }
        Update: {
          access_status?: Database["public"]["Enums"]["project_client_access_status"]
          client_id?: string
          created_at?: string
          id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_clients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_clients_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          id: string
          project_id: string
          status: Database["public"]["Enums"]["client_status"]
          user_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          project_id: string
          status?: Database["public"]["Enums"]["client_status"]
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          project_id?: string
          status?: Database["public"]["Enums"]["client_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_visibility_settings: {
        Row: {
          change_orders: boolean
          decisions: boolean
          documents: boolean
          issues: boolean
          milestones: boolean
          payments: boolean
          photos: boolean
          progress: boolean
          project_id: string
          site_updates: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          change_orders?: boolean
          decisions?: boolean
          documents?: boolean
          issues?: boolean
          milestones?: boolean
          payments?: boolean
          photos?: boolean
          progress?: boolean
          project_id: string
          site_updates?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          change_orders?: boolean
          decisions?: boolean
          documents?: boolean
          issues?: boolean
          milestones?: boolean
          payments?: boolean
          photos?: boolean
          progress?: boolean
          project_id?: string
          site_updates?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_visibility_settings_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_visibility_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          address: string | null
          code: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          organization_id: string
          progress_percentage: number
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          target_completion_date: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          organization_id: string
          progress_percentage?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_completion_date?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
          progress_percentage?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_completion_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      site_updates: {
        Row: {
          author_id: string
          created_at: string
          delays: string | null
          hidden_from_client: boolean
          id: string
          issues_text: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          project_id: string
          status: Database["public"]["Enums"]["site_update_status"]
          submitted_at: string | null
          summary: string | null
          update_date: string
          updated_at: string
          weather: string | null
          work_completed: string | null
          work_in_progress: string | null
          worker_count: number | null
        }
        Insert: {
          author_id: string
          created_at?: string
          delays?: string | null
          hidden_from_client?: boolean
          id?: string
          issues_text?: string | null
          last_edited_at?: string | null
          last_edited_by?: string | null
          project_id: string
          status?: Database["public"]["Enums"]["site_update_status"]
          submitted_at?: string | null
          summary?: string | null
          update_date?: string
          updated_at?: string
          weather?: string | null
          work_completed?: string | null
          work_in_progress?: string | null
          worker_count?: number | null
        }
        Update: {
          author_id?: string
          created_at?: string
          delays?: string | null
          hidden_from_client?: boolean
          id?: string
          issues_text?: string | null
          last_edited_at?: string | null
          last_edited_by?: string | null
          project_id?: string
          status?: Database["public"]["Enums"]["site_update_status"]
          submitted_at?: string | null
          summary?: string | null
          update_date?: string
          updated_at?: string
          weather?: string | null
          work_completed?: string | null
          work_in_progress?: string | null
          worker_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "site_updates_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_updates_last_edited_by_fkey"
            columns: ["last_edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_updates_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignee_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          milestone_id: string | null
          phase_id: string | null
          priority: Database["public"]["Enums"]["priority_level"]
          project_id: string
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        Insert: {
          assignee_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          phase_id?: string | null
          priority?: Database["public"]["Enums"]["priority_level"]
          project_id: string
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          phase_id?: string | null
          priority?: Database["public"]["Enums"]["priority_level"]
          project_id?: string
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_project_progress: {
        Args: { p_project_id: string }
        Returns: number
      }
      can_read_profile: { Args: { target_user_id: string }; Returns: boolean }
      client_has_project_access: {
        Args: { p_project_id: string }
        Returns: boolean
      }
      create_project: {
        Args: {
          p_address?: string
          p_code: string
          p_description?: string
          p_name: string
          p_start_date?: string
          p_target_completion_date?: string
        }
        Returns: Json
      }
      generate_client_access_token: {
        Args: { p_expiry_days?: number; p_project_client_id: string }
        Returns: string
      }
      has_staff_project_access: {
        Args: { p_project_id: string }
        Returns: boolean
      }
      is_org_member: { Args: { p_org_id: string }; Returns: boolean }
      is_org_owner: { Args: { p_org_id: string }; Returns: boolean }
      is_project_engineer: { Args: { p_project_id: string }; Returns: boolean }
      is_project_owner: { Args: { p_project_id: string }; Returns: boolean }
      is_super_admin: { Args: never; Returns: boolean }
      process_subscription_payments: { Args: never; Returns: undefined }
      redeem_client_token: {
        Args: { p_token: string }
        Returns: {
          client_id: string
          expires_at: string
          project_id: string
        }[]
      }
      revoke_client_access_token: {
        Args: { p_token_id: string }
        Returns: undefined
      }
      submit_organization_payment: {
        Args: {
          p_payment_id: string
          p_proof_url?: string
          p_reference: string
        }
        Returns: undefined
      }
      super_admin_reject_payment: {
        Args: { p_payment_id: string; p_reason?: string }
        Returns: undefined
      }
      super_admin_verify_payment: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      toggle_project_visibility: {
        Args: { p_category: string; p_new_value: boolean; p_project_id: string }
        Returns: Json
      }
    }
    Enums: {
      actor_type: "user" | "client" | "system"
      change_order_response: "approved" | "rejected"
      change_order_status:
        | "draft"
        | "pending_client"
        | "approved"
        | "rejected"
        | "cancelled"
      client_status: "active" | "inactive"
      decision_status: "draft" | "sent_to_client" | "responded" | "closed"
      document_category:
        | "drawings"
        | "contracts"
        | "approvals"
        | "specifications"
        | "reports"
        | "other"
      document_status: "draft" | "published"
      issue_status: "open" | "in_progress" | "resolved" | "closed"
      media_entity_type:
        | "project"
        | "site_update"
        | "task"
        | "issue"
        | "decision"
        | "change_order"
      milestone_status: "not_started" | "in_progress" | "completed"
      notification_recipient_type: "owner" | "site_engineer" | "client"
      org_role: "owner" | "site_engineer"
      org_status: "active" | "suspended"
      priority_level: "low" | "medium" | "high" | "urgent"
      project_client_access_status: "active" | "revoked"
      project_status:
        | "planning"
        | "active"
        | "on_hold"
        | "completed"
        | "cancelled"
        | "archived"
      site_update_status: "draft" | "submitted"
      task_status:
        | "todo"
        | "in_progress"
        | "blocked"
        | "completed"
        | "cancelled"
      token_status: "valid" | "expired" | "revoked"
      visibility_state: "internal" | "client_visible"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      actor_type: ["user", "client", "system"],
      change_order_response: ["approved", "rejected"],
      change_order_status: [
        "draft",
        "pending_client",
        "approved",
        "rejected",
        "cancelled",
      ],
      client_status: ["active", "inactive"],
      decision_status: ["draft", "sent_to_client", "responded", "closed"],
      document_category: [
        "drawings",
        "contracts",
        "approvals",
        "specifications",
        "reports",
        "other",
      ],
      document_status: ["draft", "published"],
      issue_status: ["open", "in_progress", "resolved", "closed"],
      media_entity_type: [
        "project",
        "site_update",
        "task",
        "issue",
        "decision",
        "change_order",
      ],
      milestone_status: ["not_started", "in_progress", "completed"],
      notification_recipient_type: ["owner", "site_engineer", "client"],
      org_role: ["owner", "site_engineer"],
      org_status: ["active", "suspended"],
      priority_level: ["low", "medium", "high", "urgent"],
      project_client_access_status: ["active", "revoked"],
      project_status: [
        "planning",
        "active",
        "on_hold",
        "completed",
        "cancelled",
        "archived",
      ],
      site_update_status: ["draft", "submitted"],
      task_status: ["todo", "in_progress", "blocked", "completed", "cancelled"],
      token_status: ["valid", "expired", "revoked"],
      visibility_state: ["internal", "client_visible"],
    },
  },
} as const
