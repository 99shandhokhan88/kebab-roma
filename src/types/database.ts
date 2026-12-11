
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_log": {
                  Row: {
                    "action": string,"admin_id": string | null,"created_at": string,"id": number,"note": string | null,"target_id": string,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"admin_id"?: string | null,"created_at"?: string,"id"?: number,"note"?: string | null,"target_id": string,"target_type": string
                  }
                  Update: {
                    "action"?: string,"admin_id"?: string | null,"created_at"?: string,"id"?: number,"note"?: string | null,"target_id"?: string,"target_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_log_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "top_reviewers"
      referencedColumns: ["id"]
    }
                  ]
                },"ingredients": {
                  Row: {
                    "category": Database["public"]['Enums']["ingredient_category"],"emoji": string | null,"id": number,"is_active": boolean,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": Database["public"]['Enums']["ingredient_category"],"emoji"?: string | null,"id"?: number,"is_active"?: boolean,"name": string,"slug": string
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["ingredient_category"],"emoji"?: string | null,"id"?: number,"is_active"?: boolean,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"places": {
                  Row: {
                    "address": string,"avg_price": number | null,"created_at": string,"created_by": string | null,"id": string,"is_ranked": boolean | null,"lat": number,"lng": number,"name": string,"neighborhood": string,"opening_hours": string | null,"osm_id": number | null,"phone": string | null,"review_count": number,"score": number | null,"score_bread": number | null,"score_meat": number | null,"score_sauce": number | null,"score_value": number | null,"slug": string,"status": Database["public"]['Enums']["place_status"],"verified_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"avg_price"?: number | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_ranked"?: never,"lat": number,"lng": number,"name": string,"neighborhood": string,"opening_hours"?: string | null,"osm_id"?: number | null,"phone"?: string | null,"review_count"?: number,"score"?: number | null,"score_bread"?: number | null,"score_meat"?: number | null,"score_sauce"?: number | null,"score_value"?: number | null,"slug"?: string,"status"?: Database["public"]['Enums']["place_status"],"verified_count"?: number
                  }
                  Update: {
                    "address"?: string,"avg_price"?: number | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_ranked"?: never,"lat"?: number,"lng"?: number,"name"?: string,"neighborhood"?: string,"opening_hours"?: string | null,"osm_id"?: number | null,"phone"?: string | null,"review_count"?: number,"score"?: number | null,"score_bread"?: number | null,"score_meat"?: number | null,"score_sauce"?: number | null,"score_value"?: number | null,"slug"?: string,"status"?: Database["public"]['Enums']["place_status"],"verified_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "places_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "places_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "top_reviewers"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"downvotes_received": number,"hidden_reviews": number,"id": string,"is_inspector": boolean,"rejected_verifications": number,"review_count": number,"role": Database["public"]['Enums']["user_role"],"trust_points": number,"upvotes_received": number,"username": string,"verified_review_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"downvotes_received"?: number,"hidden_reviews"?: number,"id": string,"is_inspector"?: boolean,"rejected_verifications"?: number,"review_count"?: number,"role"?: Database["public"]['Enums']["user_role"],"trust_points"?: number,"upvotes_received"?: number,"username": string,"verified_review_count"?: number
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"downvotes_received"?: number,"hidden_reviews"?: number,"id"?: string,"is_inspector"?: boolean,"rejected_verifications"?: number,"review_count"?: number,"role"?: Database["public"]['Enums']["user_role"],"trust_points"?: number,"upvotes_received"?: number,"username"?: string,"verified_review_count"?: number
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"id": string,"place_id": string | null,"reason": string,"reporter_id": string,"review_id": string | null,"status": Database["public"]['Enums']["report_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"place_id"?: string | null,"reason": string,"reporter_id": string,"review_id"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"place_id"?: string | null,"reason"?: string,"reporter_id"?: string,"review_id"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_place_id_fkey"
      columns: ["place_id"]
isOneToOne: false
      referencedRelation: "places"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "top_reviewers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_ingredients": {
                  Row: {
                    "ingredient_id": number,"review_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ingredient_id": number,"review_id": string
                  }
                  Update: {
                    "ingredient_id"?: number,"review_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_ingredients_ingredient_id_fkey"
      columns: ["ingredient_id"]
isOneToOne: false
      referencedRelation: "ingredient_ranking"
      referencedColumns: ["ingredient_id"]
    },{
      foreignKeyName: "review_ingredients_ingredient_id_fkey"
      columns: ["ingredient_id"]
isOneToOne: false
      referencedRelation: "ingredients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_ingredients_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_photos": {
                  Row: {
                    "created_at": string,"id": string,"path": string,"review_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"path": string,"review_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"path"?: string,"review_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_photos_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_votes": {
                  Row: {
                    "created_at": string,"review_id": string,"user_id": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"review_id": string,"user_id": string,"value": number
                  }
                  Update: {
                    "created_at"?: string,"review_id"?: string,"user_id"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_votes_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "top_reviewers"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string,"controversy": number | null,"created_at": string,"downvotes": number,"format": Database["public"]['Enums']["kebab_format"],"id": string,"is_hidden": boolean,"meat_cut_fresh": boolean | null,"overall": number | null,"place_id": string,"portion": Database["public"]['Enums']["portion_size"] | null,"price_paid": number | null,"rating_bread": number,"rating_meat": number,"rating_sauce": number,"rating_value": number,"updated_at": string,"upvotes": number,"user_id": string,"verification": Database["public"]['Enums']["verification_status"],"visited_on": string,"wilson_score": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"controversy"?: never,"created_at"?: string,"downvotes"?: number,"format": Database["public"]['Enums']["kebab_format"],"id"?: string,"is_hidden"?: boolean,"meat_cut_fresh"?: boolean | null,"overall"?: never,"place_id": string,"portion"?: Database["public"]['Enums']["portion_size"] | null,"price_paid"?: number | null,"rating_bread": number,"rating_meat": number,"rating_sauce": number,"rating_value": number,"updated_at"?: string,"upvotes"?: number,"user_id": string,"verification"?: Database["public"]['Enums']["verification_status"],"visited_on": string,"wilson_score"?: never
                  }
                  Update: {
                    "body"?: string,"controversy"?: never,"created_at"?: string,"downvotes"?: number,"format"?: Database["public"]['Enums']["kebab_format"],"id"?: string,"is_hidden"?: boolean,"meat_cut_fresh"?: boolean | null,"overall"?: never,"place_id"?: string,"portion"?: Database["public"]['Enums']["portion_size"] | null,"price_paid"?: number | null,"rating_bread"?: number,"rating_meat"?: number,"rating_sauce"?: number,"rating_value"?: number,"updated_at"?: string,"upvotes"?: number,"user_id"?: string,"verification"?: Database["public"]['Enums']["verification_status"],"visited_on"?: string,"wilson_score"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_place_id_fkey"
      columns: ["place_id"]
isOneToOne: false
      referencedRelation: "places"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "top_reviewers"
      referencedColumns: ["id"]
    }
                  ]
                },"verifications": {
                  Row: {
                    "decided_at": string | null,"decided_by": string | null,"decision": Database["public"]['Enums']["verification_status"],"id": string,"photo_path": string | null,"reject_reason": string | null,"review_id": string,"submitted_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "decided_at"?: string | null,"decided_by"?: string | null,"decision"?: Database["public"]['Enums']["verification_status"],"id"?: string,"photo_path"?: string | null,"reject_reason"?: string | null,"review_id": string,"submitted_at"?: string
                  }
                  Update: {
                    "decided_at"?: string | null,"decided_by"?: string | null,"decision"?: Database["public"]['Enums']["verification_status"],"id"?: string,"photo_path"?: string | null,"reject_reason"?: string | null,"review_id"?: string,"submitted_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verifications_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verifications_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "top_reviewers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verifications_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "ingredient_ranking": {
                  Row: {
                    "avg_overall": number | null,"category": Database["public"]['Enums']["ingredient_category"],"emoji": string | null,"ingredient_id": number,"lift": number | null,"name": string,"pct": number | null,"review_count": number | null,"slug": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"place_review_stats": {
                  Row: {
                    "formats": (Database["public"]['Enums']["kebab_format"])[] | null,"meat_answers": number | null,"meat_fresh_pct": number | null,"place_id": string,"portion_big": number | null,"portion_right": number | null,"portion_small": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reviews_place_id_fkey"
      columns: ["place_id"]
isOneToOne: false
      referencedRelation: "places"
      referencedColumns: ["id"]
    }
                  ]
                },"top_reviewers": {
                  Row: {
                    "avatar_url": string | null,"helpful_pct": number | null,"id": string,"level": Database["public"]['Enums']["trust_level"] | null,"review_count": number,"trust_points": number,"username": string,"verified_review_count": number
                  }
                  ComputedFields: never
                  Insert: {
                           "avatar_url"?: string | null,"helpful_pct"?: never,"id"?: string | null,"level"?: never,"review_count"?: number | null,"trust_points"?: number | null,"username"?: string | null,"verified_review_count"?: number | null
                         }
                        Update: {
                           "avatar_url"?: string | null,"helpful_pct"?: never,"id"?: string | null,"level"?: never,"review_count"?: number | null,"trust_points"?: number | null,"username"?: string | null,"verified_review_count"?: number | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "admin_decide_verification":
{ Args: { "p_decision": Database["public"]['Enums']["verification_status"],"p_reason"?: string,"p_verification": string }; Returns: undefined
                           },
"admin_resolve_report":
{ Args: { "p_note"?: string,"p_report": string,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"admin_set_inspector":
{ Args: { "p_note"?: string,"p_user": string,"p_value": boolean }; Returns: undefined
                           },
"admin_set_place_status":
{ Args: { "p_note"?: string,"p_place": string,"p_status": Database["public"]['Enums']["place_status"] }; Returns: undefined
                           },
"admin_set_review_hidden":
{ Args: { "p_hidden": boolean,"p_note"?: string,"p_review": string }; Returns: undefined
                           },
"admin_set_role":
{ Args: { "p_note"?: string,"p_role": Database["public"]['Enums']["user_role"],"p_user": string }; Returns: undefined
                           },
"assert_admin":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"base_ingredient_slug":
{ Args: { "f": Database["public"]['Enums']["kebab_format"] }; Returns: string
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"generate_username":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"nightly_recompute":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"place_scoring_inputs":
{ Args: { "p_now"?: string,"p_place"?: string }; Returns: {
              "base": number,"decay": number,"is_verified": boolean,"overall": number,"place_id": string,"rating_bread": number,"rating_meat": number,"rating_sauce": number,"rating_value": number,"review_id": string,"trust": number,"user_id": string,"weight": number
            }[]
                           },
"place_top_ingredients":
{ Args: { "p_limit"?: number,"p_place": string }; Returns: {
              "category": Database["public"]['Enums']["ingredient_category"],"emoji": string,"ingredient_id": number,"name": string,"pct": number,"review_count": number,"slug": string
            }[]
                           },
"recompute_all_scores":
{ Args: { "p_now"?: string }; Returns: undefined
                           },
"recompute_place_score":
{ Args: { "p_now"?: string,"p_place": string }; Returns: undefined
                           },
"recompute_trust":
{ Args: { "p_force_places"?: boolean,"p_user": string }; Returns: undefined
                           },
"request_verification":
{ Args: { "p_photo_path": string,"p_review": string }; Returns: string
                           },
"rome_day_start":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"save_review":
{ Args: { "p_body": string,"p_format": Database["public"]['Enums']["kebab_format"],"p_ingredients": (number)[],"p_meat_cut_fresh"?: boolean,"p_place": string,"p_portion"?: Database["public"]['Enums']["portion_size"],"p_price_paid"?: number,"p_rating_bread": number,"p_rating_meat": number,"p_rating_sauce": number,"p_rating_value": number,"p_visited_on": string }; Returns: string
                           },
"trust_level_of":
{ Args: { "p_user": string }; Returns: Database["public"]['Enums']["trust_level"]
                           },
"unaccent_simple":
{ Args: { "t": string }; Returns: string
                           },
"user_trust_level":
{ Args: { "p": Omit<Database["public"]['Tables']["profiles"]['Row'], Database["public"]['Tables']["profiles"]['ComputedFields']>,"p_now"?: string }; Returns: Database["public"]['Enums']["trust_level"]
                           },
"user_trust_multiplier":
{ Args: { "p": Omit<Database["public"]['Tables']["profiles"]['Row'], Database["public"]['Tables']["profiles"]['ComputedFields']>,"p_now"?: string }; Returns: number
                           },
"write_admin_log":
{ Args: { "p_action": string,"p_admin": string,"p_note": string,"p_target_id": string,"p_target_type": string }; Returns: undefined
                           }
          }
          Enums: {
            "ingredient_category": "base"|"carne"|"verdura"|"salsa"|"extra","kebab_format": "panino"|"piadina"|"piatto"|"box","place_status": "pending"|"published"|"closed"|"rejected","portion_size": "leggerino"|"giusto"|"ti_sfama","report_status": "open"|"resolved"|"dismissed","trust_level": "novice"|"taster"|"sommelier"|"inspector","user_role": "user"|"admin","verification_status": "none"|"pending"|"approved"|"rejected"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "ingredient_category": ["base", "carne", "verdura", "salsa", "extra"],"kebab_format": ["panino", "piadina", "piatto", "box"],"place_status": ["pending", "published", "closed", "rejected"],"portion_size": ["leggerino", "giusto", "ti_sfama"],"report_status": ["open", "resolved", "dismissed"],"trust_level": ["novice", "taster", "sommelier", "inspector"],"user_role": ["user", "admin"],"verification_status": ["none", "pending", "approved", "rejected"]
          }
        }
} as const
