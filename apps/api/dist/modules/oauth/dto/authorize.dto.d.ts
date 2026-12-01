export declare class AuthorizePreviewQueryDto {
    client_id?: string;
    redirect_uri?: string;
    scope?: string;
    code_challenge?: string;
    code_challenge_method?: string;
    response_type?: string;
    state?: string;
    resource?: string;
}
export declare class AuthorizeApproveDto {
    client_id?: string;
    redirect_uri?: string;
    scope?: string;
    state?: string;
    code_challenge?: string;
    code_challenge_method?: string;
    resource?: string;
    account_id?: string;
    account_ids?: string[];
    decision: 'allow' | 'deny';
}
