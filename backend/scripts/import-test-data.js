/**
 * Import test data script for Family Tree application
 * Creates 6 families with 20 people total, including realistic relationships
 */

const neo4j = require('neo4j-driver');
require('dotenv').config();

const driver = neo4j.driver(
    process.env.NEO4J_URI,
    neo4j.auth.basic(process.env.NEO4J_USER, process.env.NEO4J_PASSWORD)
);

// Test data - Single connected family tree with 3 generations (20 people)
// Root ancestor: William Smith (1920) - branching into interconnected families through marriages
const familyTreeData = {
    people: [
        // Generation 1 (Root) - 1920s
        {
            id: "smith-william",
            firstName: "William",
            lastName: "Smith",
            birthDate: "1920-05-15",
            deathDate: "1995-12-10",
            gender: "male"
        },
        {
            id: "smith-elizabeth",
            firstName: "Elizabeth",
            lastName: "Smith",
            birthDate: "1925-08-22",
            deathDate: "2010-03-18",
            gender: "female"
        },

        // Generation 2 (William & Elizabeth's children) - 1940s-1950s
        {
            id: "smith-robert",
            firstName: "Robert",
            lastName: "Smith",
            birthDate: "1945-03-15",
            deathDate: "2020-11-22",
            gender: "male"
        },
        {
            id: "johnson-mary",
            firstName: "Mary",
            lastName: "Johnson", // Married name from Johnson family
            birthDate: "1948-07-08",
            gender: "female"
        },
        {
            id: "brown-thomas",
            firstName: "Thomas",
            lastName: "Brown",
            birthDate: "1950-09-12",
            gender: "male"
        },
        {
            id: "williams-margaret",
            firstName: "Margaret",
            lastName: "Williams", // Born Williams, married Thomas Brown
            birthDate: "1952-11-30",
            gender: "female"
        },
        {
            id: "garcia-carlos",
            firstName: "Carlos",
            lastName: "Garcia",
            birthDate: "1955-04-08",
            gender: "male"
        },

        // Generation 3 (Grandchildren) - 1970s-1980s
        {
            id: "smith-david",
            firstName: "David",
            lastName: "Smith", // Robert's son
            birthDate: "1972-05-20",
            gender: "male"
        },
        {
            id: "miller-sarah",
            firstName: "Sarah",
            lastName: "Miller", // David's wife (Miller family)
            birthDate: "1975-07-14",
            gender: "female"
        },
        {
            id: "brown-james",
            firstName: "James",
            lastName: "Brown", // Thomas & Margaret's son
            birthDate: "1978-01-25",
            gender: "male"
        },
        {
            id: "davis-lisa",
            firstName: "Lisa",
            lastName: "Davis", // James's wife (Davis family)
            birthDate: "1980-06-18",
            gender: "female"
        },
        {
            id: "garcia-antonio",
            firstName: "Antonio",
            lastName: "Garcia", // Carlos's son
            birthDate: "1983-07-25",
            gender: "male"
        },
        {
            id: "williams-jennifer",
            firstName: "Jennifer",
            lastName: "Williams", // Antonio's wife (Williams family)
            birthDate: "1985-10-12",
            gender: "female"
        },

        // Generation 4 (Great-grandchildren) - 1995-2015
        {
            id: "smith-emily",
            firstName: "Emily",
            lastName: "Smith", // David & Sarah's daughter
            birthDate: "1998-09-12",
            gender: "female"
        },
        {
            id: "smith-alex",
            firstName: "Alex",
            lastName: "Smith", // David & Sarah's son
            birthDate: "2001-04-10",
            gender: "male"
        },
        {
            id: "brown-ryan",
            firstName: "Ryan",
            lastName: "Brown", // James & Lisa's son
            birthDate: "2003-03-22",
            gender: "male"
        },
        {
            id: "brown-sophia",
            firstName: "Sophia",
            lastName: "Brown", // James & Lisa's daughter
            birthDate: "2005-11-05",
            gender: "female"
        },
        {
            id: "garcia-ethan",
            firstName: "Ethan",
            lastName: "Garcia", // Antonio & Jennifer's son
            birthDate: "2010-12-08",
            gender: "male"
        },
        {
            id: "garcia-chloe",
            firstName: "Chloe",
            lastName: "Garcia", // Antonio & Jennifer's daughter
            birthDate: "2012-08-17",
            gender: "female"
        },
        {
            id: "williams-michael",
            firstName: "Michael",
            lastName: "Williams", // Jennifer's brother (single)
            birthDate: "1987-12-03",
            gender: "male"
        }
    ],
    
    relationships: [
        // Generation 1 - Root couple
        { from: "smith-william", to: "smith-elizabeth", type: "SPOUSE" },
        { from: "smith-elizabeth", to: "smith-william", type: "SPOUSE" },

        // Generation 1 to 2 - Parent/Child relationships
        { from: "smith-william", to: "smith-robert", type: "PARENT" },
        { from: "smith-elizabeth", to: "smith-robert", type: "PARENT" },
        { from: "smith-robert", to: "smith-william", type: "CHILD" },
        { from: "smith-robert", to: "smith-elizabeth", type: "CHILD" },

        { from: "smith-william", to: "brown-thomas", type: "PARENT" },
        { from: "smith-elizabeth", to: "brown-thomas", type: "PARENT" },
        { from: "brown-thomas", to: "smith-william", type: "CHILD" },
        { from: "brown-thomas", to: "smith-elizabeth", type: "CHILD" },

        { from: "smith-william", to: "garcia-carlos", type: "PARENT" },
        { from: "smith-elizabeth", to: "garcia-carlos", type: "PARENT" },
        { from: "garcia-carlos", to: "smith-william", type: "CHILD" },
        { from: "garcia-carlos", to: "smith-elizabeth", type: "CHILD" },

        // Generation 2 - Siblings
        { from: "smith-robert", to: "brown-thomas", type: "SIBLING" },
        { from: "brown-thomas", to: "smith-robert", type: "SIBLING" },
        { from: "smith-robert", to: "garcia-carlos", type: "SIBLING" },
        { from: "garcia-carlos", to: "smith-robert", type: "SIBLING" },
        { from: "brown-thomas", to: "garcia-carlos", type: "SIBLING" },
        { from: "garcia-carlos", to: "brown-thomas", type: "SIBLING" },

        // Generation 2 - Marriages (bringing in other family names)
        { from: "smith-robert", to: "johnson-mary", type: "SPOUSE" },
        { from: "johnson-mary", to: "smith-robert", type: "SPOUSE" },

        { from: "brown-thomas", to: "williams-margaret", type: "SPOUSE" },
        { from: "williams-margaret", to: "brown-thomas", type: "SPOUSE" },

        // Generation 2 to 3 - Parent/Child relationships
        { from: "smith-robert", to: "smith-david", type: "PARENT" },
        { from: "johnson-mary", to: "smith-david", type: "PARENT" },
        { from: "smith-david", to: "smith-robert", type: "CHILD" },
        { from: "smith-david", to: "johnson-mary", type: "CHILD" },

        { from: "brown-thomas", to: "brown-james", type: "PARENT" },
        { from: "williams-margaret", to: "brown-james", type: "PARENT" },
        { from: "brown-james", to: "brown-thomas", type: "CHILD" },
        { from: "brown-james", to: "williams-margaret", type: "CHILD" },

        { from: "garcia-carlos", to: "garcia-antonio", type: "PARENT" },
        { from: "garcia-antonio", to: "garcia-carlos", type: "CHILD" },

        // Generation 3 - Marriages
        { from: "smith-david", to: "miller-sarah", type: "SPOUSE" },
        { from: "miller-sarah", to: "smith-david", type: "SPOUSE" },

        { from: "brown-james", to: "davis-lisa", type: "SPOUSE" },
        { from: "davis-lisa", to: "brown-james", type: "SPOUSE" },

        { from: "garcia-antonio", to: "williams-jennifer", type: "SPOUSE" },
        { from: "williams-jennifer", to: "garcia-antonio", type: "SPOUSE" },

        // Jennifer and Michael Williams are siblings
        { from: "williams-jennifer", to: "williams-michael", type: "SIBLING" },
        { from: "williams-michael", to: "williams-jennifer", type: "SIBLING" },

        // Generation 3 to 4 - Parent/Child relationships
        { from: "smith-david", to: "smith-emily", type: "PARENT" },
        { from: "miller-sarah", to: "smith-emily", type: "PARENT" },
        { from: "smith-emily", to: "smith-david", type: "CHILD" },
        { from: "smith-emily", to: "miller-sarah", type: "CHILD" },

        { from: "smith-david", to: "smith-alex", type: "PARENT" },
        { from: "miller-sarah", to: "smith-alex", type: "PARENT" },
        { from: "smith-alex", to: "smith-david", type: "CHILD" },
        { from: "smith-alex", to: "miller-sarah", type: "CHILD" },

        { from: "brown-james", to: "brown-ryan", type: "PARENT" },
        { from: "davis-lisa", to: "brown-ryan", type: "PARENT" },
        { from: "brown-ryan", to: "brown-james", type: "CHILD" },
        { from: "brown-ryan", to: "davis-lisa", type: "CHILD" },

        { from: "brown-james", to: "brown-sophia", type: "PARENT" },
        { from: "davis-lisa", to: "brown-sophia", type: "PARENT" },
        { from: "brown-sophia", to: "brown-james", type: "CHILD" },
        { from: "brown-sophia", to: "davis-lisa", type: "CHILD" },

        { from: "garcia-antonio", to: "garcia-ethan", type: "PARENT" },
        { from: "williams-jennifer", to: "garcia-ethan", type: "PARENT" },
        { from: "garcia-ethan", to: "garcia-antonio", type: "CHILD" },
        { from: "garcia-ethan", to: "williams-jennifer", type: "CHILD" },

        { from: "garcia-antonio", to: "garcia-chloe", type: "PARENT" },
        { from: "williams-jennifer", to: "garcia-chloe", type: "PARENT" },
        { from: "garcia-chloe", to: "garcia-antonio", type: "CHILD" },
        { from: "garcia-chloe", to: "williams-jennifer", type: "CHILD" },

        // Generation 4 - Siblings
        { from: "smith-emily", to: "smith-alex", type: "SIBLING" },
        { from: "smith-alex", to: "smith-emily", type: "SIBLING" },

        { from: "brown-ryan", to: "brown-sophia", type: "SIBLING" },
        { from: "brown-sophia", to: "brown-ryan", type: "SIBLING" },

        { from: "garcia-ethan", to: "garcia-chloe", type: "SIBLING" },
        { from: "garcia-chloe", to: "garcia-ethan", type: "SIBLING" }
    ]
};

async function clearExistingData() {
    const session = driver.session();
    try {
        console.log('🗑️  Clearing existing Person nodes and relationships...');
        await session.run('MATCH (p:Person) DETACH DELETE p');
        console.log('✅ Existing data cleared');
    } finally {
        await session.close();
    }
}

async function createPeople() {
    console.log('👥 Creating people...');
    const session = driver.session();
    try {
        for (const person of familyTreeData.people) {
            await session.run(
                `CREATE (p:Person {
                    id: $id,
                    firstName: $firstName,
                    lastName: $lastName,
                    birthDate: $birthDate,
                    deathDate: $deathDate,
                    gender: $gender,
                    createdAt: datetime(),
                    updatedAt: datetime()
                })`,
                {
                    id: person.id,
                    firstName: person.firstName,
                    lastName: person.lastName,
                    birthDate: person.birthDate,
                    deathDate: person.deathDate || null,
                    gender: person.gender
                }
            );
            console.log(`   ✓ ${person.firstName} ${person.lastName} (${person.birthDate})`);
        }
        console.log('✅ All people created');
    } finally {
        await session.close();
    }
}

async function createRelationships() {
    console.log('🔗 Creating relationships...');
    const session = driver.session();
    try {
        let count = 0;
        for (const rel of familyTreeData.relationships) {
            await session.run(
                `MATCH (p1:Person {id: $fromId})
                 MATCH (p2:Person {id: $toId})
                 CREATE (p1)-[r:${rel.type} {createdAt: datetime()}]->(p2)`,
                {
                    fromId: rel.from,
                    toId: rel.to
                }
            );
            count++;
        }
        console.log(`   ✓ ${count} relationships created`);
        console.log('✅ All relationships created');
    } finally {
        await session.close();
    }
}

async function validateData() {
    console.log('🔍 Validating imported data...');
    const session = driver.session();
    try {
        // Count people
        const peopleResult = await session.run('MATCH (p:Person) RETURN count(p) as count');
        const peopleCount = peopleResult.records[0].get('count').toNumber();
        
        // Count relationships
        const relResult = await session.run('MATCH ()-[r]->() RETURN count(r) as count');
        const relCount = relResult.records[0].get('count').toNumber();
        
        // Count families (by last name)
        const familyResult = await session.run(
            'MATCH (p:Person) RETURN DISTINCT p.lastName as lastName ORDER BY lastName'
        );
        const families = familyResult.records.map(r => r.get('lastName'));
        
        console.log(`   📊 Statistics:`);
        console.log(`      People: ${peopleCount}`);
        console.log(`      Relationships: ${relCount}`);
        console.log(`      Families: ${families.length} (${families.join(', ')})`);
        
        // Validate expected counts
        if (peopleCount === 20) {
            console.log('   ✅ Correct number of people imported');
        } else {
            console.log(`   ❌ Expected 20 people, got ${peopleCount}`);
        }
        
        if (families.length === 6) {
            console.log('   ✅ Correct number of families imported');
        } else {
            console.log(`   ❌ Expected 6 families, got ${families.length}`);
        }
        
    } finally {
        await session.close();
    }
}

async function main() {
    try {
        console.log('🚀 Starting Family Tree test data import...\n');
        
        await clearExistingData();
        await createPeople();
        await createRelationships();
        await validateData();
        
        console.log('\n🎉 Test data import completed successfully!');
        console.log('💡 You can now view the family tree at http://localhost:3000/tree');
        
    } catch (error) {
        console.error('❌ Error importing test data:', error);
        process.exit(1);
    } finally {
        await driver.close();
    }
}

// Run the import
main();