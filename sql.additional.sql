create table refund_queue(
id int AUTO_INCREMENT primary key,
    sale_receipt_no varchar(50) not null,
     sale_item_id int not null,   
    return_id int not null,
    requested_by int not null, 
    company_id varchar(50),
    foreign key (sale_item_id) REFERENCES sale_items(id) on delete cascade,
    foreign key (return_id) REFERENCES return_items(id) on DELETE CASCADE,
    created_at datetime DEFAULT CURRENT_TIMESTAMP()
    
);
create table teams(
    id int AUTO_INCREMENT primary key,
    name varchar(100) not null,
    description varchar(255) not null,
    status enum('active', 'archived') default 'active',
    created_by int(11) not null,
    company_id varchar(50),
    created_at datetime DEFAULT CURRENT_TIMESTAMP(),
    foreign key created_by_fk(created_by) REFERENCES users(id) on delete set null
);

create table permissions(
    id int AUTO_INCREMENT primary key,
    name varchar(100) not null,
    description varchar(255) not null
);
create table role_permissions(
    id int AUTO_INCREMENT primary key,
    role_id int not null,
    permission_id int not null, 
    granted_by int,
    unique(role_id, permission_id),
    foreign key (role_id) REFERENCES roles(id) on DELETE CASCADE,
    foreign key (permission_id) REFERENCES permissions(id) on DELETE CASCADE, 
    foreign key (granted_by) REFERENCES users(id) on DELETE set null
);

create table activity_logs(
    id int AUTO_INCREMENT primary key,
    user_id int not null,
    action varchar(255) not null,
    details longtext,
    user_ip varchar(50),
    user_agent varchar(255),
    created_at datetime DEFAULT CURRENT_TIMESTAMP(),
    foreign key (user_id) REFERENCES users(id) on DELETE CASCADE
);

-- must be edited by debeloper role
create table api_keys(
	id int not null primary key AUTO_INCREMENT,
    org_name varchar(50) not null, -- paypal, stripe, mpesa
    key_details longtext not null,
    created_at datetime DEFAULT CURRENT_TIMESTAMP()
    
);

-- personal assigned webmail ie doe@example.com
-- not needed, read from webmail directly
create table inbox(
id int
);
-- team_chats
-- notifications
-- kanban
-- files -- associated projects

-- added by @calvins, agreed comps via zoom
-- integrations
   -- slack - important
   -- gitx - no needed
   -- zapier autos
   -- salesforce
   -- hubspot

-- authenticator
-- loggedin_devices