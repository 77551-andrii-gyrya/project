// Remove the hardcoded DEVELOPER_USERNAME and DEVELOPER_PASSWORD constants
// const DEVELOPER_USERNAME = "Andrii_Gyrya";
// const DEVELOPER_PASSWORD = "devpass";

// Update the isDeveloper check to use isDev from user data
function checkIsDeveloper(userData) {
    return userData?.isDev === true;
}

// Update UserLoggedIn function
function UserLoggedIn(userData) {
    isUserLoggedIn = true;
    currentUserData = userData || currentUserData || getSavedUser() || { 
        username: "Guest", 
        ip: "unknown", 
        lastLogin: new Date().toISOString(), 
        avatar: "Reference/profiledefault.png",
        isDev: false
    };
    isDeveloper = checkIsDeveloper(currentUserData);
    setProfileVisibility(true);
    updateAuthNav();
    updateDevNav();
    updateProfileNav();
    saveSession();
    Home();
}

// Update loadUserSession function
function loadUserSession() {
    const savedSession = localStorage.getItem("sessionData");
    if (!savedSession) {
        isUserLoggedIn = false;
        currentUserData = null;
        setProfileVisibility(false);
        isDeveloper = false;
        return;
    }

    try {
        const sessionData = JSON.parse(savedSession);
        if (sessionData?.isUserLoggedIn) {
            isUserLoggedIn = true;
            currentUserData = sessionData?.userData || null;
            setProfileVisibility(true);
            isDeveloper = checkIsDeveloper(currentUserData);
            updateProfileNav();
        } else {
            isUserLoggedIn = false;
            currentUserData = null;
            setProfileVisibility(false);
            isDeveloper = false;
        }
    } catch (error) {
        console.warn("Failed to load user session:", error);
        isUserLoggedIn = false;
        currentUserData = null;
        setProfileVisibility(false);
        isDeveloper = false;
    }
}

// Update ensureDeveloperAccount function - now checks isDev flag
async function ensureDeveloperAccount() {
    // Check if any user has isDev = true in Supabase
    try {
        const { data, error } = await supabaseClient
            .from('user_stats')
            .select('*')
            .eq('isDev', true)
            .maybeSingle();
            
        if (!error && data) {
            // Developer account exists
            return;
        }
    } catch (error) {
        console.warn('Could not check for developer account:', error);
    }
    
    // If no developer exists, create one with the first admin user
    // This is a fallback - in production you'd want a more secure way
    console.log('No developer account found. Please set isDev=true for a user in Supabase.');
}

// Update submitReg function to handle isDev
async function submitReg() {
    const username = document.getElementById("newUsername").value.trim();
    const newEmail = document.getElementById("newEmail").value.trim().toLowerCase();
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const status = document.getElementById("RegisterStatus");

    if (!username || !newEmail || !newPassword || !confirmPassword) {
        status.innerText = "Please complete all registration fields.";
        return;
    }

    if (username.length < 3) {
        status.innerText = "Username must be at least 3 characters.";
        return;
    }

    if (newPassword !== confirmPassword) {
        status.innerText = "Passwords do not match!";
        return;
    }

    if (newPassword.length < 4) {
        status.innerText = "Password must be at least 4 characters.";
        return;
    }

    // Check if username already exists
    const existingUser = findUser(username);
    if (existingUser) {
        status.innerText = "Username already taken. Please choose another.";
        return;
    }

    // Check if email already exists
    const users = getSavedUsers();
    const existingEmail = users.find(u => u.email === newEmail);
    if (existingEmail) {
        status.innerText = "Email already registered. Please login or use another email.";
        return;
    }

    try {
        const { data, error } = await signUp(newEmail, newPassword);
        if (error) {
            status.innerText = error.message || "Registration failed.";
            return;
        }

        const user = data?.user;
        if (!user) {
            status.innerText = "Registration successful! Please check your email to verify your account.";
            registerFormHTML.style.display = "none";
            loginFormHTML.style.display = "block";
            return;
        }

        // Check if this is the first user - make them developer
        const allUsers = getSavedUsers();
        const isFirstUser = allUsers.length === 0;
        
        // Check if any developer already exists
        const existingDev = allUsers.find(u => u.isDev === true);
        const shouldBeDev = isFirstUser && !existingDev;

        const savedUser = {
            id: user.id,
            username: username,
            email: newEmail,
            ip: await retrieveIP(),
            lastLogin: new Date().toISOString(),
            banned: false,
            notifications: [],
            messages: [],
            avatar: "Reference/profiledefault.png",
            isDev: shouldBeDev
        };
        
        saveUserCredentials(savedUser);

        // Also save isDev to Supabase user_stats
        try {
            await fetch(`${API_BASE_URL}/users/${user.id}/stats`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    total_sheets: 0,
                    total_ratings: 0,
                    total_comments: 0,
                    isDev: shouldBeDev
                })
            });
        } catch (statsError) {
            console.warn('Could not save user stats:', statsError);
        }

        status.innerText = shouldBeDev ? 
            "Registration successful! You are the first user and have been granted Developer status." : 
            "Registration successful! You are now logged in.";
        
        if (shouldBeDev) {
            alert("Welcome! You are the first user and have been granted Developer permissions.");
        } else {
            alert("Registration successful! Welcome, " + username + "!");
        }
        
        UserLoggedIn(savedUser);
        loginFormHTML.style.display = "none";
        registerFormHTML.style.display = "none";
        
        // Clear form fields
        document.getElementById("newUsername").value = "";
        document.getElementById("newEmail").value = "";
        document.getElementById("newPassword").value = "";
        document.getElementById("confirmPassword").value = "";
        
    } catch (error) {
        status.innerText = error.message || "Registration failed.";
    }
}

// Update submitLog function to check isDev
async function submitLog() {
    const username = document.getElementById("loginUsername").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;
    
    if (!username || !email || !password) {
        alert("Please enter username, email and password.");
        return;
    }

    try {
        const { data, error } = await signIn(email, password);
        if (error) {
            alert(error.message || "Login failed. Please check your credentials.");
            return;
        }

        const user = data?.user;
        if (!user) {
            alert("Login failed: no user returned.");
            return;
        }

        let savedUser = findUser(username);
        if (!savedUser) {
            const users = getSavedUsers();
            const existingUser = users.find(u => u.email === email);
            if (existingUser) {
                savedUser = existingUser;
                if (savedUser.username !== username) {
                    const updatedUsers = users.filter(u => u.username !== savedUser.username);
                    savedUser.username = username;
                    updatedUsers.push(savedUser);
                    setSavedUsers(updatedUsers);
                }
            } else {
                // Check if any developer exists
                const allUsers = getSavedUsers();
                const existingDev = allUsers.find(u => u.isDev === true);
                
                savedUser = {
                    id: user.id,
                    username: username,
                    email: email,
                    ip: await retrieveIP(),
                    lastLogin: new Date().toISOString(),
                    banned: false,
                    notifications: [],
                    messages: [],
                    avatar: "Reference/profiledefault.png",
                    isDev: !existingDev && allUsers.length === 0 // First user becomes dev
                };
                saveUserCredentials(savedUser);

                // Save isDev to Supabase
                try {
                    await fetch(`${API_BASE_URL}/users/${user.id}/stats`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            total_sheets: 0,
                            total_ratings: 0,
                            total_comments: 0,
                            isDev: savedUser.isDev
                        })
                    });
                } catch (statsError) {
                    console.warn('Could not save user stats:', statsError);
                }
            }
        } else {
            savedUser.id = user.id;
            savedUser.email = email;
            savedUser.ip = await retrieveIP();
            savedUser.lastLogin = new Date().toISOString();
            
            // Ensure isDev is preserved
            if (savedUser.isDev === undefined) {
                savedUser.isDev = false;
            }
            
            saveUserCredentials(savedUser);
        }

        // Fetch isDev from Supabase to ensure it's up to date
        try {
            const statsResponse = await fetch(`${API_BASE_URL}/users/${savedUser.id}/stats`);
            if (statsResponse.ok) {
                const stats = await statsResponse.json();
                if (stats && stats.isDev !== undefined) {
                    savedUser.isDev = stats.isDev;
                    saveUserCredentials(savedUser);
                }
            }
        } catch (statsError) {
            console.warn('Could not fetch user stats:', statsError);
        }

        alert("Logged in successfully!");
        UserLoggedIn(savedUser);
        loginFormHTML.style.display = "none";
        registerFormHTML.style.display = "none";
        setLoginStatus("");
        
        document.getElementById("loginUsername").value = "";
        document.getElementById("email").value = "";
        document.getElementById("password").value = "";
        
    } catch (error) {
        alert(error.message || "Login failed.");
    }
}

// Update renderProfile to show developer status
function renderProfile() {
    const profileUsername = document.getElementById("ProfileUsername");
    const profileIP = document.getElementById("ProfileIP");
    const profileLastLogin = document.getElementById("ProfileLastLogin");
    const profileStatus = document.getElementById("ProfileStatus");

    profileUsername.innerText = currentUserData?.username || "Unknown";
    profileIP.innerText = currentUserData?.ip || "Unknown";
    profileLastLogin.innerText = currentUserData?.lastLogin ? new Date(currentUserData.lastLogin).toLocaleString() : "Never";
    
    const isDev = currentUserData?.isDev === true;
    document.getElementById("ProfileStatus").innerHTML = isDev ? 
        "✅ <strong>Developer status active.</strong> You have access to developer features." : 
        "Update your password below.";
    
    document.getElementById("profileCurrentPassword").value = "";
    document.getElementById("profileNewPassword").value = "";
    document.getElementById("profileConfirmNewPassword").value = "";
    
    const avatarPreview = document.getElementById("ProfileAvatarPreview");
    const avatarSrc = currentUserData?.avatar || "Reference/profiledefault.png";
    if (avatarPreview) {
        avatarPreview.src = avatarSrc;
    }
    updateProfileNav();
    const stats = getProfileStats(currentUserData.username);
    const statsElement = document.getElementById("ProfileStats");
    if (statsElement) {
        statsElement.innerHTML = `
            <div class="profile-stats">
                <p><strong>Developer:</strong> ${isDev ? "✅ Yes" : "❌ No"}</p>
                <p><strong>Uploads:</strong> ${stats.totalUploads}</p>
                <p><strong>Comments:</strong> ${stats.totalComments}</p>
                <p><strong>Ratings given:</strong> ${stats.totalRatings}</p>
                <p><strong>Average rating given:</strong> ${stats.averageGiven}</p>
            </div>
        `;
    }
    document.getElementById("profileAvatarFile").value = "";
    renderCommunityUsers();
    renderInbox();
}

// Add a developer management function in the Developer Panel
function toggleUserDevStatus() {
    if (!isDeveloper) {
        alert("Developer access required.");
        return;
    }
    
    const username = document.getElementById("DevUsername").value.trim();
    if (!username) {
        alert("Enter a username to toggle developer status.");
        return;
    }
    
    const user = findUser(username);
    if (!user) {
        alert("User not found.");
        return;
    }
    
    if (user.username === currentUserData.username) {
        alert("You cannot change your own developer status.");
        return;
    }
    
    user.isDev = !user.isDev;
    saveUserCredentials(user);
    
    // Update in Supabase too
    try {
        fetch(`${API_BASE_URL}/users/${user.id}/stats`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                isDev: user.isDev
            })
        });
    } catch (error) {
        console.warn('Could not update dev status in Supabase:', error);
    }
    
    document.getElementById("DevOutput").innerText = `User ${username} is now ${user.isDev ? 'a Developer' : 'not a Developer'}.`;
}